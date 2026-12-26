-- Staff sign-up and the invite accept/reject flow.
-- Part 2: functions and constraints that use the new enum values.

-- ---------------------------------------------------------------------------
-- Invitation roles: 'staff' is now grantable too.
-- ---------------------------------------------------------------------------
alter table public.institution_invitations
  drop constraint if exists invitations_role_allowed;
alter table public.institution_invitations
  add constraint invitations_role_allowed check (
    role in (
      'institution_admin', 'faculty_admin', 'department_admin',
      'staff', 'lecturer', 'student'
    )
  );

-- ---------------------------------------------------------------------------
-- Activity trail: record a declined invitation.
-- ---------------------------------------------------------------------------
create or replace function public.log_invitation_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_institution_activity(
      new.institution_id,
      'invitation.created',
      format('Invitation for %s with role %s created', new.email, new.role),
      jsonb_build_object('role', new.role, 'email', new.email, 'expires_at', new.expires_at)
    );
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.accepted_at is not null and old.accepted_at is null then
      perform public.log_institution_activity(
        new.institution_id,
        'invitation.accepted',
        format('Invitation for %s accepted', new.email),
        jsonb_build_object('role', new.role, 'email', new.email)
      );
    elsif new.declined_at is not null and old.declined_at is null then
      perform public.log_institution_activity(
        new.institution_id,
        'invitation.declined',
        format('Invitation for %s declined', new.email),
        jsonb_build_object('role', new.role, 'email', new.email)
      );
    elsif new.revoked_at is not null and old.revoked_at is null then
      perform public.log_institution_activity(
        new.institution_id,
        'invitation.revoked',
        format('Invitation for %s revoked', new.email),
        jsonb_build_object('role', new.role, 'email', new.email)
      );
    end if;
    return new;
  end if;

  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Sign-up metadata -> pending request.
--   Staff sign-up carries a staff_type. A sign-up that carries an invitation
--   token skips the signup_requests row: the invitation itself grants the role.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_kind text := nullif(v_meta ->> 'acadence_signup_kind', '');
  v_institution text := nullif(v_meta ->> 'acadence_institution_id', '');
  v_programme_id text := nullif(v_meta ->> 'acadence_programme_id', '');
  v_invite text := nullif(v_meta ->> 'acadence_invitation_token', '');
  v_staff_type text := nullif(v_meta ->> 'acadence_staff_type', '');
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), '')
    ),
    nullif(lower(new.email), '')
  )
  on conflict (id) do nothing;

  -- Invited accounts get their role by accepting the invitation instead.
  if v_invite is not null then
    return new;
  end if;

  if v_kind is null or v_kind not in ('institution', 'staff', 'lecturer', 'student') then
    return new;
  end if;

  begin
    insert into public.signup_requests (
      user_id, email, kind, institution_id, identifier, alternate_identifier,
      full_name, first_name, last_name, phone, institution_name, institution_slug,
      institution_type, level, programme, programme_code, programme_id, staff_type
    )
    values (
      new.id,
      lower(coalesce(new.email, '')),
      v_kind::public.signup_kind,
      case
        when v_institution ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
          then v_institution::uuid
        else null
      end,
      nullif(btrim(v_meta ->> 'acadence_identifier'), ''),
      nullif(btrim(v_meta ->> 'acadence_alternate_identifier'), ''),
      nullif(btrim(v_meta ->> 'acadence_full_name'), ''),
      nullif(btrim(v_meta ->> 'acadence_first_name'), ''),
      nullif(btrim(v_meta ->> 'acadence_last_name'), ''),
      nullif(btrim(v_meta ->> 'acadence_phone'), ''),
      nullif(btrim(v_meta ->> 'acadence_institution_name'), ''),
      lower(nullif(btrim(v_meta ->> 'acadence_institution_slug'), '')),
      nullif(btrim(v_meta ->> 'acadence_institution_type'), ''),
      case
        when (v_meta ->> 'acadence_level') ~ '^[0-9]+$'
          then (v_meta ->> 'acadence_level')::integer
        else null
      end,
      nullif(btrim(v_meta ->> 'acadence_programme'), ''),
      nullif(btrim(v_meta ->> 'acadence_programme_code'), ''),
      case
        when v_programme_id ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
          then v_programme_id::uuid
        else null
      end,
      case
        when v_kind = 'staff' and v_staff_type in ('teaching', 'non_teaching')
          then v_staff_type
        else null
      end
    );
  exception
    when unique_violation or check_violation then
      null;
  end;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Sign-up approval
--   Teaching staff (and older lecturer claims) still match the lecturer roster
--   by staff number. Non-teaching staff get a 'staff' membership without a
--   teaching roster record. Student handling is unchanged from the JAMB rules.
-- ---------------------------------------------------------------------------
create or replace function public.approve_signup_request(
  p_request uuid,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.signup_requests;
  v_institution uuid;
  v_role public.membership_role;
  v_roster uuid;
  v_membership uuid;
  v_actor uuid := (select auth.uid());
  v_programme uuid;
  v_programme_name text;
  v_first text;
  v_last text;
  v_matric text;
  v_identifier text;
  v_alternate text;
  v_matched_jamb boolean := false;
  v_email text;
begin
  if v_actor is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_request
    from public.signup_requests
   where id = p_request
   for update;

  if v_request.id is null then
    raise exception 'That sign-up request does not exist.' using errcode = 'P0002';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'That request was already %.' , v_request.status
      using errcode = '23505';
  end if;

  if v_request.kind = 'institution' then
    if not public.is_platform_super_admin() then
      raise exception 'Only a platform super admin can approve an institution.'
        using errcode = '42501';
    end if;

    insert into public.institutions (name, slug, type, status)
    values (
      v_request.institution_name,
      coalesce(v_request.institution_slug,
        regexp_replace(lower(v_request.institution_name), '[^a-z0-9]+', '-', 'g')),
      coalesce(v_request.institution_type, 'university'),
      'active'
    )
    returning id into v_institution;

    insert into public.institution_memberships (
      institution_id, user_id, role, status, invited_email, accepted_at
    )
    values (
      v_institution, v_request.user_id, 'institution_admin', 'active',
      v_request.email, now()
    )
    on conflict (institution_id, user_id) do update
      set role = 'institution_admin', status = 'active',
          accepted_at = coalesce(public.institution_memberships.accepted_at, now())
    returning id into v_membership;
  else
    v_institution := v_request.institution_id;

    if not coalesce(
      public.is_platform_actor()
      or public.auth_role(v_institution) = 'institution_admin',
      false
    ) then
      raise exception 'Your role cannot approve this claim.' using errcode = '42501';
    end if;

    if v_request.kind in ('lecturer', 'staff')
       and coalesce(v_request.staff_type, 'teaching') = 'teaching' then
      v_role := 'lecturer';
      select id into v_roster
        from public.lecturers
       where institution_id = v_institution
         and upper(staff_number) = upper(coalesce(v_request.identifier, ''))
       limit 1;

      if v_roster is null then
        raise exception 'No lecturer with staff number % is on the roster. Import the roster first.',
          coalesce(v_request.identifier, '(missing)')
          using errcode = 'P0002';
      end if;

      if exists (
        select 1 from public.lecturers
        where id = v_roster and user_id is not null and user_id <> v_request.user_id
      ) then
        raise exception 'That staff number is already linked to another account.'
          using errcode = '23505';
      end if;

      update public.lecturers
         set user_id = v_request.user_id
       where id = v_roster;
    elsif v_request.kind = 'staff' then
      -- Non-teaching staff have no teaching roster record.
      v_role := 'staff';
    else
      v_role := 'student';
      v_identifier := nullif(btrim(coalesce(v_request.identifier, '')), '');
      v_alternate := nullif(btrim(coalesce(v_request.alternate_identifier, '')), '');

      -- Match the roster by matriculation number first, then by JAMB number.
      if v_identifier is not null then
        select id into v_roster
          from public.students
         where institution_id = v_institution
           and upper(matric_number) = upper(v_identifier)
         limit 1;
      end if;

      if v_roster is null and v_alternate is not null then
        select id into v_roster
          from public.students
         where institution_id = v_institution
           and upper(jamb_registration_number) = upper(v_alternate)
         limit 1;

        if v_roster is not null then
          v_matched_jamb := true;
        end if;
      end if;

      if v_roster is not null then
        if exists (
          select 1 from public.students
          where id = v_roster and user_id is not null and user_id <> v_request.user_id
        ) then
          if v_matched_jamb then
            raise exception 'JAMB registration number % is already registered to another account.',
              v_alternate
              using errcode = '23505';
          end if;

          raise exception 'That matriculation number is already registered to another account.'
            using errcode = '23505';
        end if;

        update public.students
           set user_id = v_request.user_id
         where id = v_roster;
      else
        -- No roster match: a student record needs a real matriculation number,
        -- so a JAMB-only claim waits until the roster carries that student.
        v_matric := v_identifier;
        if v_matric is null then
          raise exception 'No student with JAMB registration number % is on the roster. Add the student''s matriculation number to the roster first, then approve.',
            coalesce(v_alternate, '(missing)')
            using errcode = 'P0002';
        end if;

        -- If a student with this matric already exists, link it instead.
        select id into v_roster
          from public.students
         where institution_id = v_institution
           and upper(matric_number) = upper(v_matric)
         limit 1;

        if v_roster is not null then
          if exists (
            select 1 from public.students
            where id = v_roster and user_id is not null and user_id <> v_request.user_id
          ) then
            raise exception 'That matriculation number is already registered to another account.'
              using errcode = '23505';
          end if;

          update public.students
             set user_id = v_request.user_id
           where id = v_roster;
        else
          v_first := coalesce(nullif(btrim(v_request.first_name), ''),
                              nullif(split_part(coalesce(v_request.full_name, ''), ' ', 1), ''));
          v_last := coalesce(nullif(btrim(v_request.last_name), ''),
                             nullif(btrim(substring(coalesce(v_request.full_name, '') from position(' ' in coalesce(v_request.full_name, '')) + 1)), ''),
                             v_first);

          if v_first is null then v_first := v_matric; end if;
          if v_last is null then v_last := v_first; end if;

          -- Prefer the programme chosen from the dropdown.
          if v_request.programme_id is not null then
            v_programme := v_request.programme_id;
          else
            -- Fall back to resolving by name (exact, then a contains match).
            v_programme_name := coalesce(nullif(btrim(v_request.programme), ''),
                                        nullif(btrim(v_request.programme_code), ''));
            if v_programme_name is not null then
              select id into v_programme
                from public.programmes
               where institution_id = v_institution
                 and lower(name) like '%' || lower(v_programme_name) || '%'
               order by char_length(name)
               limit 1;
            end if;
          end if;

          -- Avoid a duplicate email on the students table.
          v_email := v_request.email;
          if v_email is not null and exists (
            select 1 from public.students
            where institution_id = v_institution
              and lower(email) = lower(v_email)
          ) then
            v_email := null;
          end if;

          begin
            insert into public.students (
              institution_id, user_id, matric_number, jamb_registration_number,
              first_name, last_name, email, programme_id, level, status
            )
            values (
              v_institution, v_request.user_id, v_matric, v_alternate,
              v_first, v_last, v_email, v_programme,
              coalesce(v_request.level, 100), 'active'
            )
            returning id into v_roster;
          exception
            when unique_violation then
              select id into v_roster
                from public.students
               where institution_id = v_institution
                 and upper(matric_number) = upper(v_matric)
               limit 1;

              if v_roster is null and v_alternate is not null then
                select id into v_roster
                  from public.students
                 where institution_id = v_institution
                   and upper(jamb_registration_number) = upper(v_alternate)
                 limit 1;

                if v_roster is not null then
                  v_matched_jamb := true;
                end if;
              end if;

              if v_roster is null then
                raise;
              end if;

              if exists (
                select 1 from public.students
                where id = v_roster and user_id is not null and user_id <> v_request.user_id
              ) then
                if v_matched_jamb then
                  raise exception 'JAMB registration number % is already registered to another account.',
                    v_alternate
                    using errcode = '23505';
                end if;

                raise exception 'That matriculation number is already registered to another account.'
                  using errcode = '23505';
              end if;

              update public.students
                 set user_id = v_request.user_id
               where id = v_roster;
          end;
        end if;
      end if;
    end if;

    insert into public.institution_memberships (
      institution_id, user_id, role, status, invited_email, accepted_at
    )
    values (v_institution, v_request.user_id, v_role, 'active', v_request.email, now())
    on conflict (institution_id, user_id) do update
      set role = excluded.role,
          status = 'active',
          accepted_at = coalesce(public.institution_memberships.accepted_at, now())
    returning id into v_membership;
  end if;

  -- Record the derived programme id/code on the request for reference.
  if v_programme is not null then
    update public.signup_requests
       set programme_id = coalesce(programme_id, v_programme),
           programme_code = coalesce(programme_code, (select code from public.programmes where id = v_programme))
     where id = v_request.id
       and programme_id is null;
  end if;

  update public.signup_requests
     set status = 'approved',
         institution_id = coalesce(v_institution, institution_id),
         reviewed_by = v_actor,
         reviewed_at = now(),
         review_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = v_request.id;

  return coalesce(v_institution, v_membership);
end;
$$;

revoke all on function public.approve_signup_request(uuid, text) from public, anon;
grant execute on function public.approve_signup_request(uuid, text)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Institution admin cap: at most 3 institution admins per institution.
-- ---------------------------------------------------------------------------
create or replace function public.guard_institution_admin_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if new.role <> 'institution_admin'
     or new.status not in ('active', 'invited')
     or new.institution_id is null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.role = 'institution_admin'
       and old.status in ('active', 'invited')
       and old.institution_id = new.institution_id then
      return new;
    end if;

    select count(*) into v_count
      from public.institution_memberships
     where institution_id = new.institution_id
       and role = 'institution_admin'
       and status in ('active', 'invited')
       and id <> old.id;
  else
    select count(*) into v_count
      from public.institution_memberships
     where institution_id = new.institution_id
       and role = 'institution_admin'
       and status in ('active', 'invited');
  end if;

  if v_count >= 3 then
    raise exception 'An institution can have at most 3 institution admins. Remove one or wait for a pending invitation to end.'
      using errcode = 'P0003';
  end if;

  return new;
end;
$$;

drop trigger if exists institution_memberships_admin_limit on public.institution_memberships;
create trigger institution_memberships_admin_limit
  before insert or update of role, status, institution_id on public.institution_memberships
  for each row execute function public.guard_institution_admin_limit();

-- ---------------------------------------------------------------------------
-- create_invitation: allow staff, enforce the admin cap including pending
-- invitations, and ignore declined invitations.
-- ---------------------------------------------------------------------------
create or replace function public.create_invitation(
  p_institution uuid,
  p_email text,
  p_role public.membership_role,
  p_expires_in_days integer default 14
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := (select auth.uid());
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_token text;
  v_days integer := greatest(1, least(coalesce(p_expires_in_days, 14), 60));
  v_admin_count integer;
  v_pending_admins integer;
begin
  if v_actor is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if p_role not in ('institution_admin', 'faculty_admin', 'department_admin', 'staff', 'lecturer', 'student') then
    raise exception 'role % cannot be invited', p_role using errcode = '42501';
  end if;

  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'a valid email address is required' using errcode = '22023';
  end if;

  -- coalesce is essential: auth_role() is NULL for a non-member, and
  -- `not (false or null)` is NULL, which would silently skip the guard.
  if not coalesce(
    public.is_platform_admin()
      or public.auth_role(p_institution) = 'institution_admin',
    false
  ) then
    raise exception 'not allowed to invite members to this institution'
      using errcode = '42501';
  end if;

  if not exists (select 1 from public.institutions where id = p_institution) then
    raise exception 'institution not found' using errcode = 'P0002';
  end if;

  if exists (
    select 1
    from public.institution_invitations
    where institution_id = p_institution
      and lower(email) = v_email
      and accepted_at is null
      and revoked_at is null
      and declined_at is null
  ) then
    raise exception 'an invitation is already pending for %', v_email
      using errcode = '23505';
  end if;

  if exists (
    select 1
    from public.institution_memberships m
    join auth.users u on u.id = m.user_id
    where m.institution_id = p_institution
      and lower(u.email) = v_email
  ) then
    raise exception 'that address already belongs to a member of this institution'
      using errcode = '23505';
  end if;

  if p_role = 'institution_admin' then
    select count(*) into v_admin_count
      from public.institution_memberships
     where institution_id = p_institution
       and role = 'institution_admin'
       and status in ('active', 'invited');

    select count(*) into v_pending_admins
      from public.institution_invitations
     where institution_id = p_institution
       and role = 'institution_admin'
       and accepted_at is null
       and revoked_at is null
       and declined_at is null
       and expires_at > now();

    if v_admin_count + v_pending_admins >= 3 then
      raise exception 'An institution can have at most 3 institution admins. Remove one or wait for a pending invitation to end.'
        using errcode = 'P0003';
    end if;
  end if;

  -- Two v4 UUIDs give ~244 bits of randomness without depending on pgcrypto.
  v_token := replace(gen_random_uuid()::text, '-', '')
          || replace(gen_random_uuid()::text, '-', '');

  insert into public.institution_invitations (
    institution_id, email, role, token_hash, invited_by, expires_at, last_sent_at
  )
  values (
    p_institution, v_email, p_role, public.invitation_token_hash(v_token),
    v_actor, now() + make_interval(days => v_days), now()
  );

  return v_token;
end;
$$;

revoke all on function public.create_invitation(uuid, text, public.membership_role, integer)
  from public, anon;
grant execute on function public.create_invitation(uuid, text, public.membership_role, integer)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- invitation_preview: adds declined state, slug, claimed_at and has_account.
-- ---------------------------------------------------------------------------
drop function if exists public.invitation_preview(text);

create function public.invitation_preview(p_token text)
returns table (
  institution_id uuid,
  institution_name text,
  institution_slug text,
  email text,
  role public.membership_role,
  state text,
  expires_at timestamptz,
  claimed_at timestamptz,
  has_account boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    i.institution_id,
    inst.name,
    inst.slug,
    i.email,
    i.role,
    case
      when i.accepted_at is not null then 'accepted'
      when i.revoked_at is not null then 'revoked'
      when i.declined_at is not null then 'declined'
      when i.expires_at <= now() then 'expired'
      else 'pending'
    end,
    i.expires_at,
    i.claimed_at,
    exists (
      select 1 from auth.users u
       where lower(u.email) = lower(i.email)
    )
  from public.institution_invitations i
  join public.institutions inst on inst.id = i.institution_id
  where i.token_hash = public.invitation_token_hash(p_token);
$$;

revoke all on function public.invitation_preview(text) from public;
grant execute on function public.invitation_preview(text)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- claim_invitation_token: an invited person accepts before having an account.
-- ---------------------------------------------------------------------------
create or replace function public.claim_invitation_token(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invitation public.institution_invitations;
begin
  select * into v_invitation
    from public.institution_invitations
   where token_hash = public.invitation_token_hash(p_token)
     for update;

  if v_invitation.id is null then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
  if v_invitation.accepted_at is not null then
    raise exception 'invitation already accepted' using errcode = '23505';
  end if;
  if v_invitation.revoked_at is not null then
    raise exception 'invitation was revoked' using errcode = '23505';
  end if;
  if v_invitation.declined_at is not null then
    raise exception 'invitation was declined' using errcode = '23505';
  end if;
  if v_invitation.expires_at <= now() then
    raise exception 'invitation has expired' using errcode = '23505';
  end if;

  update public.institution_invitations
     set claimed_at = coalesce(claimed_at, now())
   where id = v_invitation.id;

  return v_invitation.id;
end;
$$;

revoke all on function public.claim_invitation_token(text) from public;
grant execute on function public.claim_invitation_token(text)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- decline_invitation_token: reject an invitation. Anyone with the link can do
-- this, because the invited person may not have an account yet.
-- ---------------------------------------------------------------------------
create or replace function public.decline_invitation_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invitation public.institution_invitations;
begin
  select * into v_invitation
    from public.institution_invitations
   where token_hash = public.invitation_token_hash(p_token)
     for update;

  if v_invitation.id is null then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
  if v_invitation.accepted_at is not null then
    raise exception 'invitation already accepted' using errcode = '23505';
  end if;
  if v_invitation.revoked_at is not null then
    raise exception 'invitation was revoked' using errcode = '23505';
  end if;
  if v_invitation.expires_at <= now() then
    raise exception 'invitation has expired' using errcode = '23505';
  end if;
  if v_invitation.declined_at is not null then
    return;
  end if;

  update public.institution_invitations
     set declined_at = now()
   where id = v_invitation.id;
end;
$$;

revoke all on function public.decline_invitation_token(text) from public;
grant execute on function public.decline_invitation_token(text)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- accept_invitation_token: creates the membership. Works for a direct accept
-- by an existing account and for a claimed invite completed after sign-up and
-- email confirmation. Enforces the institution admin limit.
-- ---------------------------------------------------------------------------
create or replace function public.accept_invitation_token(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := (select auth.uid());
  v_invitation public.institution_invitations;
  v_email text;
  v_membership uuid;
  v_admin_count integer;
begin
  if v_actor is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_invitation
    from public.institution_invitations
   where token_hash = public.invitation_token_hash(p_token)
     for update;

  if v_invitation.id is null then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
  if v_invitation.accepted_at is not null then
    raise exception 'invitation already accepted' using errcode = '23505';
  end if;
  if v_invitation.revoked_at is not null then
    raise exception 'invitation was revoked' using errcode = '23505';
  end if;
  if v_invitation.declined_at is not null then
    raise exception 'invitation was declined' using errcode = '23505';
  end if;
  if v_invitation.expires_at <= now() then
    raise exception 'invitation has expired' using errcode = '23505';
  end if;

  select lower(u.email) into v_email from auth.users u where u.id = v_actor;

  if v_email is null or v_email <> lower(v_invitation.email) then
    raise exception 'this invitation was issued to a different email address'
      using errcode = '42501';
  end if;

  if v_invitation.role = 'institution_admin' then
    select count(*) into v_admin_count
      from public.institution_memberships
     where institution_id = v_invitation.institution_id
       and role = 'institution_admin'
       and status in ('active', 'invited')
       and user_id <> v_actor;

    if v_admin_count >= 3 then
      raise exception 'An institution can have at most 3 institution admins. Remove one or wait for a pending invitation to end.'
        using errcode = 'P0003';
    end if;
  end if;

  insert into public.institution_memberships (
    institution_id, user_id, role, status, faculty_id, department_id,
    invited_email, invited_by, accepted_at
  )
  values (
    v_invitation.institution_id, v_actor, v_invitation.role, 'active',
    v_invitation.faculty_id, v_invitation.department_id,
    v_invitation.email, v_invitation.invited_by, now()
  )
  on conflict (institution_id, user_id) do update
    set role = excluded.role,
        status = 'active',
        faculty_id = excluded.faculty_id,
        department_id = excluded.department_id,
        invited_email = excluded.invited_email,
        invited_by = excluded.invited_by,
        accepted_at = coalesce(public.institution_memberships.accepted_at, now())
  returning id into v_membership;

  update public.institution_invitations
     set accepted_at = now(),
         claimed_at = coalesce(claimed_at, now())
   where id = v_invitation.id;

  return v_membership;
end;
$$;

revoke all on function public.accept_invitation_token(text) from public, anon;
grant execute on function public.accept_invitation_token(text)
  to authenticated, service_role;
