-- ============================================================================
-- Phase 9.5 — Self sign-up, platform role tiers and lecture notices
--
-- Decisions implemented (ASSUMPTIONS_REGISTER OQ-060 … OQ-079)
--   * Public sign-up for lecturers and students; an institution signs up but
--     stays unusable until a platform super admin approves it.
--   * A student's identity is their matriculation number, with the JAMB
--     registration number as a fallback. The login credential remains a
--     personal email address.
--   * The platform is split into `super_admin` (above) and `platform_staff`.
--     Platform staff run academic structure, facilities, timetable generation,
--     conflict triage and roster imports for any tenant; every action lands in
--     that tenant's activity trail.
--   * Tenant setup is exclusive to platform staff. An institution may opt into
--     self-service setup with public.institutions.self_service_setup.
--   * A lecturer posts a notice per dated occurrence. The notice is separate
--     from the published timetable version; cancelling a lecture never mutates
--     the published snapshot.
--
-- Renaming the two platform roles keeps every existing policy valid: enum
-- constants are stored by OID, so `role <> 'platform_admin'` becomes
-- `role <> 'super_admin'` automatically. Function bodies are text, so the
-- helper at the bottom recreates the one that names the old label.
-- ============================================================================

do $$
begin
  if exists (
    select 1
    from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'membership_role' and e.enumlabel = 'platform_admin'
  ) then
    alter type public.membership_role rename value 'platform_admin' to 'super_admin';
  end if;
  if exists (
    select 1
    from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'membership_role' and e.enumlabel = 'support_operator'
  ) then
    alter type public.membership_role rename value 'support_operator' to 'platform_staff';
  end if;
end
$$;

-- A membership that is waiting for staff review (roster claim) rather than a
-- token invitation. Invitations keep using `invited`.
alter type public.membership_status add value if not exists 'pending_approval';

-- ---------------------------------------------------------------------------
-- Institution setup policy
-- ---------------------------------------------------------------------------
alter table public.institutions
  add column if not exists self_service_setup boolean not null default false;

comment on column public.institutions.self_service_setup is
  'When true the institution may change its own academic structure and facilities. Off by default: the Acadence platform team owns setup.';

-- ---------------------------------------------------------------------------
-- Student identity: JAMB registration number as a fallback identifier
-- ---------------------------------------------------------------------------
alter table public.students
  add column if not exists jamb_registration_number text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'students_jamb_format'
  ) then
    alter table public.students
      add constraint students_jamb_format
      check (
        jamb_registration_number is null
        or jamb_registration_number ~ '^[A-Za-z0-9][A-Za-z0-9/_-]{5,29}$'
      );
  end if;
end
$$;

create unique index if not exists students_jamb_unique
  on public.students (institution_id, upper(jamb_registration_number))
  where jamb_registration_number is not null;

-- ---------------------------------------------------------------------------
-- Sign-up requests
--   Created by the auth trigger from the metadata the sign-up form submits, so
--   the request exists even when email confirmation delays the first session.
--   Nothing here grants access: approval is a separate, privileged command.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'signup_kind') then
    create type public.signup_kind as enum ('institution', 'lecturer', 'student');
  end if;
  if not exists (select 1 from pg_type where typname = 'signup_status') then
    create type public.signup_status as enum ('pending', 'approved', 'rejected', 'cancelled');
  end if;
end
$$;

create table if not exists public.signup_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null check (position('@' in email) > 1),
  kind public.signup_kind not null,
  status public.signup_status not null default 'pending',
  institution_id uuid references public.institutions (id) on delete cascade,
  identifier text check (identifier is null or char_length(identifier) between 2 and 64),
  alternate_identifier text
    check (alternate_identifier is null or char_length(alternate_identifier) between 2 and 64),
  full_name text check (full_name is null or char_length(full_name) <= 160),
  phone text check (phone is null or char_length(phone) <= 32),
  institution_name text check (institution_name is null or char_length(institution_name) between 2 and 160),
  institution_slug text check (institution_slug is null or institution_slug ~ '^[a-z0-9][a-z0-9-]{2,59}$'),
  institution_type text check (institution_type is null or char_length(institution_type) <= 40),
  review_note text check (review_note is null or char_length(review_note) <= 300),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint signup_requests_institution_scope check (
    -- A new-institution request carries the chosen name; institution_id is
    -- filled in only once the tenant exists and the request is approved.
    (kind = 'institution' and institution_name is not null)
    or (kind <> 'institution' and institution_id is not null)
  )
);

create index if not exists signup_requests_status_idx
  on public.signup_requests (status, created_at desc);
create index if not exists signup_requests_institution_idx
  on public.signup_requests (institution_id, status, created_at desc);
create index if not exists signup_requests_user_idx
  on public.signup_requests (user_id);

-- One open application per person per target.
create unique index if not exists signup_requests_one_pending
  on public.signup_requests (user_id, kind, coalesce(institution_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where status = 'pending';

drop trigger if exists signup_requests_set_updated_at on public.signup_requests;
create trigger signup_requests_set_updated_at
  before update on public.signup_requests
  for each row execute function public.set_updated_at();

-- Sign-up metadata is user-supplied. Only a pending request is created here;
-- approval re-validates the payload and is limited to the platform team.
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

  -- `not in` is NULL (so false to IF) when the metadata key is absent.
  if v_kind is null or v_kind not in ('institution', 'lecturer', 'student') then
    return new;
  end if;

  begin
    insert into public.signup_requests (
      user_id, email, kind, institution_id, identifier, alternate_identifier,
      full_name, phone, institution_name, institution_slug, institution_type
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
      nullif(btrim(v_meta ->> 'acadence_phone'), ''),
      nullif(btrim(v_meta ->> 'acadence_institution_name'), ''),
      lower(nullif(btrim(v_meta ->> 'acadence_institution_slug'), '')),
      nullif(btrim(v_meta ->> 'acadence_institution_type'), '')
    );
  exception
    when unique_violation or check_violation then
      -- A duplicate open application, or a malformed payload, never blocks
      -- account creation: the person can still sign in and correct it.
      null;
  end;

  return new;
end;
$$;

-- Public list for the lecturer/student sign-up form. Only the name and slug of
-- active institutions are exposed, never their settings or members.
create or replace function public.list_active_institutions()
returns table (id uuid, name text, slug text)
language sql
stable
security definer
set search_path = public
as $$
  select i.id, i.name, i.slug
  from public.institutions i
  where i.status = 'active'
  order by i.name;
$$;

revoke all on function public.list_active_institutions() from public;
grant execute on function public.list_active_institutions() to anon, authenticated, service_role;

-- The Phase 2 constraint named only the old super-admin label, and the unique
-- index guarded one platform membership. Both now cover the two platform roles:
-- their membership has no institution, while every tenant role needs one.
alter table public.institution_memberships
  drop constraint if exists memberships_institution_required;

alter table public.institution_memberships
  add constraint memberships_institution_required check (
    (
      role in ('super_admin', 'platform_staff')
      and institution_id is null
      and faculty_id is null
      and department_id is null
    )
    or (
      role not in ('super_admin', 'platform_staff')
      and institution_id is not null
    )
  );

drop index if exists public.memberships_one_platform_role;
create unique index if not exists memberships_one_platform_role
  on public.institution_memberships (user_id)
  where role in ('super_admin', 'platform_staff');

-- ---------------------------------------------------------------------------
-- Platform role helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_platform_actor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.institution_memberships
    where user_id = (select auth.uid())
      and role in ('super_admin', 'platform_staff')
      and status = 'active'
      and institution_id is null
  );
$$;

create or replace function public.is_platform_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.institution_memberships
    where user_id = (select auth.uid())
      and role = 'super_admin'
      and status = 'active'
      and institution_id is null
  );
$$;

-- Kept under its original name because dozens of policies call it. It now
-- means "any platform actor", not only the super admin.
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_actor();
$$;

revoke all on function public.is_platform_actor() from public, anon;
revoke all on function public.is_platform_super_admin() from public, anon;
grant execute on function public.is_platform_actor() to authenticated, service_role;
grant execute on function public.is_platform_super_admin() to authenticated, service_role;

-- Platform actors see every tenant. Returning `institution_admin` from
-- auth_role() is deliberate: it lets the existing tenant policies accept a
-- platform actor without rewriting every policy, and platform staff are
-- already trusted with tenant setup.
create or replace function public.auth_institution_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select institution_id
  from public.institution_memberships
  where user_id = (select auth.uid())
    and status = 'active'
    and institution_id is not null
  union
  select id from public.institutions where public.is_platform_actor();
$$;

create or replace function public.auth_role(p_institution uuid)
returns public.membership_role
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_platform_actor() then 'institution_admin'::public.membership_role
    else (
      select role
      from public.institution_memberships
      where user_id = (select auth.uid())
        and institution_id = p_institution
        and status = 'active'
      limit 1
    )
  end;
$$;

-- Setup is platform-owned unless the institution opted into self-service.
create or replace function public.institution_can_self_serve(p_institution uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_actor()
    or exists (
      select 1 from public.institutions
      where id = p_institution and self_service_setup
    );
$$;

revoke all on function public.institution_can_self_serve(uuid) from public, anon;
grant execute on function public.institution_can_self_serve(uuid) to authenticated, service_role;

-- Applied to the structural tables (see the trigger loop below). Roster
-- corrections on students/lecturers stay open to institution admins, as
-- decided, but creating faculties, rooms or sessions does not.
create or replace function public.guard_institution_setup()
returns trigger
language plpgsql
set search_path = public
as $$
-- Deliberately SECURITY INVOKER: current_user must be the API role that is
-- writing, so fixture and migration writes as the table owner are allowed.
declare
  v_record jsonb;
  v_institution uuid;
begin
  v_record := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_institution := (v_record ->> 'institution_id')::uuid;

  if v_institution is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  -- Only API roles are gated. Migrations, fixtures and service_role write as
  -- the table owner and must not be blocked by a tenant policy.
  if current_user not in ('authenticated', 'anon') then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if public.is_platform_actor() or public.institution_can_self_serve(v_institution) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  raise exception using
    errcode = '42501',
    message = 'Academic and facility setup is handled by the Acadence platform team. Ask them to make this change, or turn on self-service setup for this institution.';
end;
$$;

revoke all on function public.guard_institution_setup() from public, anon;
grant execute on function public.guard_institution_setup() to authenticated, service_role;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'campuses', 'faculties', 'departments', 'academic_sessions', 'semesters',
    'programmes', 'courses', 'programme_courses', 'buildings', 'rooms',
    'room_features', 'room_feature_links', 'room_availability', 'room_bookings',
    'scheduling_runs'
  ] loop
    if exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = v_table
    ) then
      execute format('drop trigger if exists %I on public.%I', v_table || '_guard_setup', v_table);
      execute format(
        'create trigger %I before insert or update or delete on public.%I
         for each row execute function public.guard_institution_setup()',
        v_table || '_guard_setup', v_table
      );
    end if;
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Lecture notices
--   One notice per dated occurrence. It never touches the published version,
--   so a cancellation is visible immediately without republishing.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'lecture_notice_status') then
    create type public.lecture_notice_status as enum ('holds', 'cancelled');
  end if;
end
$$;

create table if not exists public.lecture_notices (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  entry_id uuid not null,
  occurrence_date date not null,
  status public.lecture_notice_status not null,
  message text check (message is null or char_length(btrim(message)) between 1 and 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lecture_notices_entry_over_time unique (entry_id, occurrence_date),
  constraint lecture_notices_entry_same_tenant
    foreign key (institution_id, entry_id)
    references public.timetable_entries (institution_id, id) on delete cascade
);

create index if not exists lecture_notices_entry_idx
  on public.lecture_notices (entry_id, occurrence_date);
create index if not exists lecture_notices_upcoming_idx
  on public.lecture_notices (institution_id, occurrence_date desc);

drop trigger if exists lecture_notices_set_updated_at on public.lecture_notices;
create trigger lecture_notices_set_updated_at
  before update on public.lecture_notices
  for each row execute function public.set_updated_at();

-- Read access: tenant administrators, the lecturer(s) teaching the entry, and
-- the students enrolled in its group or offering.
create or replace function public.auth_can_read_lecture_notice(
  p_institution uuid,
  p_entry uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_entry public.timetable_entries;
  v_lecturer uuid;
  v_student uuid;
begin
  select * into v_entry
    from public.timetable_entries
   where id = p_entry and institution_id = p_institution;

  if v_entry.id is null then
    return false;
  end if;

  if public.is_platform_actor()
     or public.auth_role(p_institution) in ('institution_admin', 'faculty_admin', 'department_admin') then
    return true;
  end if;

  v_lecturer := public.auth_lecturer_id(p_institution);
  if v_lecturer is not null then
    if v_entry.lecturer_id = v_lecturer then
      return true;
    end if;
    if v_entry.offering_id is not null and exists (
      select 1 from public.course_offering_lecturers l
      where l.offering_id = v_entry.offering_id
        and l.lecturer_id = v_lecturer
        and l.role = 'lead'
        and l.archived_at is null
    ) then
      return true;
    end if;
  end if;

  select id into v_student
    from public.students
   where institution_id = p_institution
     and user_id = (select auth.uid())
   limit 1;

  if v_student is not null then
    if v_entry.group_id is not null and exists (
      select 1 from public.student_group_members m
      where m.group_id = v_entry.group_id
        and m.student_id = v_student
        and m.archived_at is null
    ) then
      return true;
    end if;

    if v_entry.offering_id is not null and exists (
      select 1
      from public.course_offering_groups og
      join public.student_group_members m on m.group_id = og.group_id
      where og.offering_id = v_entry.offering_id
        and og.archived_at is null
        and m.student_id = v_student
        and m.archived_at is null
    ) then
      return true;
    end if;
  end if;

  return false;
end;
$$;

revoke all on function public.auth_can_read_lecture_notice(uuid, uuid) from public, anon;
grant execute on function public.auth_can_read_lecture_notice(uuid, uuid)
  to authenticated, service_role;

-- Post (or replace) the notice for one dated occurrence of a published entry.
create or replace function public.post_lecture_notice(
  p_entry uuid,
  p_date date,
  p_status public.lecture_notice_status,
  p_message text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry public.timetable_entries;
  v_version public.timetable_versions;
  v_semester public.semesters;
  v_role public.membership_role;
  v_actor uuid := (select auth.uid());
  v_lecturer uuid;
  v_allowed boolean := false;
  v_notice uuid;
begin
  if v_actor is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_entry
    from public.timetable_entries
   where id = p_entry;

  if v_entry.id is null or v_entry.version_id is null then
    raise exception 'Choose a class from the published timetable.'
      using errcode = 'P0001';
  end if;

  select * into v_version from public.timetable_versions where id = v_entry.version_id;
  select * into v_semester from public.semesters where id = v_version.semester_id;

  if v_version.status <> 'published' then
    raise exception 'Only the live published timetable can carry notices.'
      using errcode = 'P0001';
  end if;

  if p_date < v_semester.teaching_starts_on or p_date > v_semester.teaching_ends_on then
    raise exception 'That date is outside the semester teaching window.'
      using errcode = '22023';
  end if;

  if extract(isodow from p_date)::smallint <> v_entry.day_of_week then
    raise exception 'That date is not a % for this class.',
      case v_entry.day_of_week
        when 1 then 'Monday' when 2 then 'Tuesday' when 3 then 'Wednesday'
        when 4 then 'Thursday' when 5 then 'Friday' when 6 then 'Saturday'
        else 'Sunday'
      end
      using errcode = '22023';
  end if;

  v_role := public.auth_role(v_entry.institution_id);

  if public.is_platform_actor() or v_role in ('institution_admin', 'faculty_admin') then
    v_allowed := true;
  elsif v_role = 'department_admin' then
    v_allowed := v_entry.department_id is not null
      and v_entry.department_id in (select public.auth_department_ids(v_entry.institution_id));
  else
    v_lecturer := public.auth_lecturer_id(v_entry.institution_id);
    if v_lecturer is not null then
      v_allowed := v_entry.lecturer_id = v_lecturer
        or (
          v_entry.offering_id is not null
          and exists (
            select 1 from public.course_offering_lecturers l
            where l.offering_id = v_entry.offering_id
              and l.lecturer_id = v_lecturer
              and l.role = 'lead'
              and l.archived_at is null
          )
        );
    end if;
  end if;

  if not v_allowed then
    raise exception 'Only the lead lecturer of this class or an administrator can post a notice.'
      using errcode = '42501';
  end if;

  insert into public.lecture_notices (
    institution_id, entry_id, occurrence_date, status, message, created_by
  )
  values (v_entry.institution_id, v_entry.id, p_date, p_status,
          nullif(btrim(coalesce(p_message, '')), ''), v_actor)
  on conflict (entry_id, occurrence_date) do update
    set status = excluded.status,
        message = excluded.message,
        created_by = excluded.created_by,
        updated_at = now()
  returning id into v_notice;

  perform public.log_institution_activity(
    v_entry.institution_id,
    'notice.posted',
    format('Lecture notice set to %s for %s', p_status, p_date),
    jsonb_build_object('entry_id', v_entry.id, 'date', p_date, 'status', p_status)
  );

  return v_notice;
end;
$$;

revoke all on function public.post_lecture_notice(uuid, date, public.lecture_notice_status, text)
  from public, anon;
grant execute on function public.post_lecture_notice(uuid, date, public.lecture_notice_status, text)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Approval commands
-- ---------------------------------------------------------------------------

-- Approves an institution application (creating the tenant) or a lecturer or
-- student roster claim (linking the account to its roster record).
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

    -- coalesce is essential: auth_role() is NULL for a non-member, and
    -- `not (false or null)` is NULL, which would skip the guard entirely.
    if not coalesce(
      public.is_platform_actor()
      or public.auth_role(v_institution) = 'institution_admin',
      false
    ) then
      raise exception 'Your role cannot approve this claim.' using errcode = '42501';
    end if;

    if v_request.kind = 'lecturer' then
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
    else
      v_role := 'student';
      select id into v_roster
        from public.students
       where institution_id = v_institution
         and (
           upper(matric_number) = upper(coalesce(v_request.identifier, ''))
           or (
             v_request.alternate_identifier is not null
             and upper(jamb_registration_number) = upper(v_request.alternate_identifier)
           )
         )
       limit 1;

      if v_roster is null then
        raise exception 'No student matches that matriculation or JAMB number. Import the roster first, then approve.'
          using errcode = 'P0002';
      end if;

      if exists (
        select 1 from public.students
        where id = v_roster and user_id is not null and user_id <> v_request.user_id
      ) then
        raise exception 'That student record is already linked to another account.'
          using errcode = '23505';
      end if;

      update public.students
         set user_id = v_request.user_id
       where id = v_roster;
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

create or replace function public.reject_signup_request(
  p_request uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.signup_requests;
  v_actor uuid := (select auth.uid());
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
    raise exception 'That request was already %.', v_request.status
      using errcode = '23505';
  end if;

  if v_request.kind = 'institution' then
    if not public.is_platform_super_admin() then
      raise exception 'Only a platform super admin can reject an institution.'
        using errcode = '42501';
    end if;
  elsif not coalesce(
    public.is_platform_actor()
    or public.auth_role(v_request.institution_id) = 'institution_admin',
    false
  ) then
    raise exception 'Your role cannot reject this claim.' using errcode = '42501';
  end if;

  update public.signup_requests
     set status = 'rejected',
         reviewed_by = v_actor,
         reviewed_at = now(),
         review_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = v_request.id;
end;
$$;

revoke all on function public.reject_signup_request(uuid, text) from public, anon;
grant execute on function public.reject_signup_request(uuid, text)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Institution guards
--   Status, slug and the self-service flag are platform controls. The Phase 3
--   guard named the old super-admin role through is_platform_admin(), which now
--   also matches platform staff, so it is restated here with the tighter check.
-- ---------------------------------------------------------------------------
create or replace function public.guard_institution_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status and not public.is_platform_super_admin() then
    raise exception 'only a platform super admin can change institution status'
      using errcode = '42501';
  end if;

  if new.slug is distinct from old.slug and not public.is_platform_super_admin() then
    raise exception 'only a platform super admin can change the institution slug'
      using errcode = '42501';
  end if;

  -- A tenant administrator may read the flag but never change it. The check is
  -- limited to actual tenant members so migrations and fixtures (which run with
  -- no JWT) can still set the initial value.
  if new.self_service_setup is distinct from old.self_service_setup
     and coalesce(public.auth_role(old.id) = 'institution_admin', false)
     and not public.is_platform_actor() then
    raise exception 'only the platform team can change the self-service setup flag'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.signup_requests enable row level security;
alter table public.lecture_notices enable row level security;

drop policy if exists signup_requests_select on public.signup_requests;
create policy signup_requests_select on public.signup_requests
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_platform_actor()
    or (
      institution_id is not null
      and public.auth_role(institution_id) = 'institution_admin'
    )
  );

-- No insert/update policy: writes go through the definer commands above, so a
-- pending request can never be approved by editing its row.

drop policy if exists lecture_notices_select on public.lecture_notices;
create policy lecture_notices_select on public.lecture_notices
  for select to authenticated
  using (public.auth_can_read_lecture_notice(institution_id, entry_id));

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
grant select on public.signup_requests to authenticated;
grant select on public.lecture_notices to authenticated;
grant all on public.signup_requests, public.lecture_notices to service_role;
revoke all on public.signup_requests, public.lecture_notices from anon;

-- The institution application carries the tenant's branding choices later; for
-- now the applicant can read their own request and the platform approves it.
