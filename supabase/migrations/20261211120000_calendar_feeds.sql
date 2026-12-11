-- Acadence · Phase 10 · Academic calendar feeds
--
-- Decisions this migration implements (ASSUMPTIONS_REGISTER OQ-080 … OQ-084)
--   * A calendar feed is a secret link per person, not per institution. The
--     raw token is shown once and stored only as a SHA-256 hash, like an
--     invitation token.
--   * Resolving a token returns the account it belongs to. The route then
--     reads only that person's classes and calendar events, so no tenant row
--     is readable by a stranger who guesses a token.
--   * A feed token never grants an account, never changes a record and stops
--     working the moment the membership is not active or the token is revoked.
--   * Anyone signed in may hold one feed per institution, whatever the role.
--     A person with no personal classes (for example an institution admin)
--     still gets the academic calendar in the feed.
--   * Hashes use core PostgreSQL sha256(), not pgcrypto, so the migration does
--     not depend on the extensions schema.
--   * Hashing and resolution are separate functions: the hash helper is not
--     callable by `anon`, while `resolve_calendar_feed` must be, because the
--     calendar client fetches the URL with no session.

-- ---------------------------------------------------------------------------
-- Feed tokens
-- ---------------------------------------------------------------------------
create table if not exists public.calendar_feed_tokens (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

-- One live feed per person per institution. Creating a new link revokes the
-- previous one, so a lost link can be replaced without leaving two doors open.
create unique index if not exists calendar_feed_tokens_live_key
  on public.calendar_feed_tokens (user_id, institution_id)
  where revoked_at is null;

create index if not exists calendar_feed_tokens_user_idx
  on public.calendar_feed_tokens (user_id, created_at desc);

alter table public.calendar_feed_tokens enable row level security;

drop policy if exists calendar_feed_tokens_select on public.calendar_feed_tokens;
create policy calendar_feed_tokens_select on public.calendar_feed_tokens
  for select to authenticated
  using (user_id = auth.uid());

-- No INSERT, UPDATE or DELETE grant: rows change only through the commands
-- below, so a client cannot mint a token or revive a revoked one.
grant select on public.calendar_feed_tokens to authenticated;
revoke insert, update, delete on public.calendar_feed_tokens from authenticated, anon;

-- ---------------------------------------------------------------------------
-- Token hashing
-- ---------------------------------------------------------------------------
create or replace function public.calendar_feed_token_hash(p_token text)
returns text
language sql
immutable
set search_path = public
as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;

revoke all on function public.calendar_feed_token_hash(text) from public, anon;
grant execute on function public.calendar_feed_token_hash(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Issue and revoke
-- ---------------------------------------------------------------------------

-- Creates a feed for the caller's active institution and returns the raw token
-- exactly once. The browser never chooses the user or the tenant.
create or replace function public.create_calendar_feed(p_institution uuid default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_institution uuid;
  v_token text;
begin
  if v_user is null then
    raise exception 'Sign in before creating a calendar feed.' using errcode = '42501';
  end if;

  select m.institution_id
    into v_institution
    from public.institution_memberships m
   where m.user_id = v_user
     and m.status = 'active'
     and m.institution_id is not null
     and (p_institution is null or m.institution_id = p_institution)
   order by m.accepted_at desc nulls last
   limit 1;

  if v_institution is null then
    raise exception 'An active institution membership is required.' using errcode = '42501';
  end if;

  update public.calendar_feed_tokens
     set revoked_at = now()
   where user_id = v_user
     and institution_id = v_institution
     and revoked_at is null;

  -- Two v4 UUIDs give ~244 bits of randomness without depending on pgcrypto.
  v_token := replace(gen_random_uuid()::text, '-', '')
          || replace(gen_random_uuid()::text, '-', '');

  insert into public.calendar_feed_tokens (institution_id, user_id, token_hash)
  values (v_institution, v_user, public.calendar_feed_token_hash(v_token));

  return v_token;
end;
$$;

revoke all on function public.create_calendar_feed(uuid) from public, anon;
grant execute on function public.create_calendar_feed(uuid) to authenticated;

-- Revokes every live feed the caller holds, or only the one for the given
-- institution. Returns how many links were closed.
create or replace function public.revoke_calendar_feed(p_institution uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_count integer;
begin
  if v_user is null then
    raise exception 'Sign in before revoking a calendar feed.' using errcode = '42501';
  end if;

  update public.calendar_feed_tokens
     set revoked_at = now()
   where user_id = v_user
     and revoked_at is null
     and (p_institution is null or institution_id = p_institution);

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.revoke_calendar_feed(uuid) from public, anon;
grant execute on function public.revoke_calendar_feed(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Resolve (called by the feed route, no session)
-- ---------------------------------------------------------------------------

-- Returns the account behind a live token, or no row. A token belonging to a
-- suspended or revoked membership resolves to nothing, so access follows the
-- membership, not the link.
create or replace function public.resolve_calendar_feed(p_token text)
returns table (
  institution_id uuid,
  user_id uuid,
  role public.membership_role,
  institution_name text,
  timezone text,
  display_name text
)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_row public.calendar_feed_tokens;
  v_role public.membership_role;
begin
  if p_token is null or length(p_token) < 32 then
    return;
  end if;

  select t.*
    into v_row
    from public.calendar_feed_tokens t
   where t.token_hash = public.calendar_feed_token_hash(p_token)
     and t.revoked_at is null;

  if not found then
    return;
  end if;

  select m.role
    into v_role
    from public.institution_memberships m
   where m.user_id = v_row.user_id
     and m.institution_id = v_row.institution_id
     and m.status = 'active'
   limit 1;

  if v_role is null then
    return;
  end if;

  update public.calendar_feed_tokens
     set last_used_at = now()
   where id = v_row.id;

  return query
    select v_row.institution_id,
           v_row.user_id,
           v_role,
           i.name,
           i.timezone,
           coalesce(p.full_name, '')
      from public.institutions i
      left join public.profiles p on p.id = v_row.user_id
     where i.id = v_row.institution_id;
end;
$$;

revoke all on function public.resolve_calendar_feed(text) from public;
grant execute on function public.resolve_calendar_feed(text) to anon, authenticated, service_role;
