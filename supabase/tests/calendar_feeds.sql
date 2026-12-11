-- Acadence · Phase 10 · Calendar feed tokens
--
-- Runs after every migration as `authenticated` with a JWT subject, then as
-- `anon` for the feed route's lookup, so grants and definer commands decide
-- every outcome.
--
-- Tenants: Tau (feed owners) and Upsilon (neighbour).
-- Covers: a token is issued only to an active member, 64 hex characters are
-- returned once, only a hash is stored, a user sees only their own token row,
-- `anon` cannot read the table, resolution returns the owner, revocation,
-- replacement, suspension and cross-tenant isolation.

\set ON_ERROR_STOP on
set client_min_messages = warning;

-- ---------------------------------------------------------------------------
-- Seed (as the cluster owner, before switching to authenticated)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('ca1e0000-0000-4000-8000-0000000000a1', 'lead.tau@cf10.test',    '{"full_name":"Tara Tau"}'),
  ('ca1e0000-0000-4000-8000-0000000000a2', 'admin.ups@cf10.test',   '{"full_name":"Uche Upsilon"}'),
  ('ca1e0000-0000-4000-8000-0000000000a3', 'waiting.tau@cf10.test', '{"full_name":"Wale Waiting"}');

insert into public.institutions (id, name, slug, status, timezone) values
  ('ca1e0000-0000-4000-8000-000000000001', 'Tau University', 'tau-10-university', 'active', 'Africa/Lagos'),
  ('ca1e0000-0000-4000-8000-000000000002', 'Upsilon College', 'ups-10-college', 'active', 'Africa/Lagos');

insert into public.institution_memberships (
  institution_id, user_id, role, status, accepted_at
) values
  ('ca1e0000-0000-4000-8000-000000000001', 'ca1e0000-0000-4000-8000-0000000000a1',
   'lecturer', 'active', now()),
  ('ca1e0000-0000-4000-8000-000000000002', 'ca1e0000-0000-4000-8000-0000000000a2',
   'institution_admin', 'active', now()),
  ('ca1e0000-0000-4000-8000-000000000001', 'ca1e0000-0000-4000-8000-0000000000a3',
   'student', 'invited', null);

-- Profiles are created by the auth trigger with the metadata full name.

-- ---------------------------------------------------------------------------
-- 1. Only an active member gets a token
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"ca1e0000-0000-4000-8000-0000000000a3","role":"authenticated"}',
  false
);
set role authenticated;

select test.expect_error(
  'select public.create_calendar_feed()',
  '42501',
  'an invited, not active, member cannot create a feed'
);

-- ---------------------------------------------------------------------------
-- 2. A member creates a feed and receives the raw token once
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"ca1e0000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);

select set_config('test.feed_token', public.create_calendar_feed(), false);

select test.assert(
  length(current_setting('test.feed_token')) = 64,
  'the token is 64 hex characters'
);

select test.assert(
  (select count(*) from public.calendar_feed_tokens) = 1,
  'the caller sees exactly their own feed row'
);

select test.assert(
  (select token_hash from public.calendar_feed_tokens limit 1)
    <> current_setting('test.feed_token'),
  'only the hash is stored, never the raw token'
);

select test.assert(
  (select token_hash from public.calendar_feed_tokens limit 1)
    = public.calendar_feed_token_hash(current_setting('test.feed_token')),
  'the stored hash matches the token helper'
);

select test.assert(
  (select institution_id from public.calendar_feed_tokens limit 1)
    = 'ca1e0000-0000-4000-8000-000000000001',
  'the feed belongs to the member''s active institution'
);

select test.assert(
  (select last_used_at from public.calendar_feed_tokens limit 1) is null,
  'a new feed has not been fetched yet'
);

-- A client cannot mint or revive rows directly.
select test.expect_error(
  $$insert into public.calendar_feed_tokens (institution_id, user_id, token_hash)
    values ('ca1e0000-0000-4000-8000-000000000001',
            'ca1e0000-0000-4000-8000-0000000000a1', 'forged')$$,
  '42501',
  'a client cannot insert a feed token'
);

select test.expect_error(
  $$update public.calendar_feed_tokens set revoked_at = null$$,
  '42501',
  'a client cannot update a feed token'
);

-- ---------------------------------------------------------------------------
-- 3. Another tenant cannot read the row
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"ca1e0000-0000-4000-8000-0000000000a2","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.calendar_feed_tokens) = 0,
  'a member of another tenant sees no feed rows'
);

-- ---------------------------------------------------------------------------
-- 4. The feed route resolves a live token without a session
-- ---------------------------------------------------------------------------
reset role;
set role anon;

select test.expect_error(
  'select count(*) from public.calendar_feed_tokens',
  '42501',
  'anon cannot read the token table'
);

select test.assert(
  (
    select count(*)
    from public.resolve_calendar_feed(current_setting('test.feed_token'))
  ) = 1,
  'a live token resolves for anon'
);

select test.assert(
  (
    select institution_id
    from public.resolve_calendar_feed(current_setting('test.feed_token'))
  ) = 'ca1e0000-0000-4000-8000-000000000001',
  'resolution returns the owning tenant'
);

select test.assert(
  (
    select user_id
    from public.resolve_calendar_feed(current_setting('test.feed_token'))
  ) = 'ca1e0000-0000-4000-8000-0000000000a1',
  'resolution returns the owning account'
);

select test.assert(
  (
    select role
    from public.resolve_calendar_feed(current_setting('test.feed_token'))
  ) = 'lecturer',
  'resolution returns the member role'
);

select test.assert(
  (
    select display_name
    from public.resolve_calendar_feed(current_setting('test.feed_token'))
  ) = 'Tara Tau',
  'resolution returns the display name for the calendar title'
);

select test.assert(
  (select count(*) from public.resolve_calendar_feed('not-a-real-token-value-000000000000000000')) = 0,
  'an unknown token resolves to nothing'
);

select test.assert(
  (select count(*) from public.resolve_calendar_feed(null)) = 0,
  'a null token resolves to nothing'
);

-- A successful fetch is recorded.
reset role;

select test.assert(
  (select last_used_at from public.calendar_feed_tokens limit 1) is not null,
  'resolution records the last fetch'
);

-- ---------------------------------------------------------------------------
-- 5. Revocation closes the door immediately
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"ca1e0000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);
set role authenticated;

select test.assert(
  public.revoke_calendar_feed() = 1,
  'revoking reports one closed link'
);

select test.assert(
  (select count(*) from public.calendar_feed_tokens where revoked_at is null) = 0,
  'no live link remains after revocation'
);

reset role;
set role anon;

select test.assert(
  (select count(*) from public.resolve_calendar_feed(current_setting('test.feed_token'))) = 0,
  'a revoked token resolves to nothing'
);

-- ---------------------------------------------------------------------------
-- 6. A new link replaces the old one
-- ---------------------------------------------------------------------------
reset role;
select set_config(
  'request.jwt.claims',
  '{"sub":"ca1e0000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);
set role authenticated;

select set_config('test.first_token', public.create_calendar_feed(), false);
select set_config('test.second_token', public.create_calendar_feed(), false);

select test.assert(
  (select count(*) from public.calendar_feed_tokens where revoked_at is null) = 1,
  'creating a second link keeps one live feed'
);

reset role;
set role anon;

select test.assert(
  (select count(*) from public.resolve_calendar_feed(current_setting('test.first_token'))) = 0,
  'the replaced token stops working'
);

select test.assert(
  (select count(*) from public.resolve_calendar_feed(current_setting('test.second_token'))) = 1,
  'the replacement token works'
);

-- ---------------------------------------------------------------------------
-- 7. Access follows the membership, not the link
-- ---------------------------------------------------------------------------
reset role;

update public.institution_memberships
   set status = 'suspended'
 where user_id = 'ca1e0000-0000-4000-8000-0000000000a1'
   and institution_id = 'ca1e0000-0000-4000-8000-000000000001';

set role anon;

select test.assert(
  (select count(*) from public.resolve_calendar_feed(current_setting('test.second_token'))) = 0,
  'a suspended membership makes the link resolve to nothing'
);

reset role;

update public.institution_memberships
   set status = 'active'
 where user_id = 'ca1e0000-0000-4000-8000-0000000000a1'
   and institution_id = 'ca1e0000-0000-4000-8000-000000000001';

select test.assert(
  (select count(*) from public.resolve_calendar_feed(current_setting('test.second_token'))) = 1,
  'reactivating the membership restores the same link'
);
