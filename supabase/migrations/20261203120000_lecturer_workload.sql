-- ===========================================================================
-- Phase 9 — lecturer workload
--
--   Contact hours are derived from the live published timetable, so workload
--   can never drift from what lecturers actually teach (OQ-052). A weekly
--   pattern is expanded against the semester's teaching dates and the
--   calendar's holiday events: a Wednesday class in a 13-week semester with
--   one holiday Wednesday counts twelve occurrences.
--
--   A department's workload for one semester is one record:
--
--   * `lecturer_workloads` holds the manual non-teaching figure per lecturer
--     plus the values captured at submission (contact hours, resolved limit,
--     teaching weeks). It is keyed by semester and lecturer.
--   * `workload_submissions` is the approval record for a whole department and
--     semester (OQ-056). Department Admin submits, Institution Admin approves
--     and a rejection carries a reason.
--   * `workload_limits` stores faculty and lecturer overrides. The institution
--     default stays in `institution_settings.default_max_contact_hours`, and
--     the most specific limit wins: lecturer > faculty > institution
--     (OQ-053).
--
--   Approval records the accepted load; it does not gate publication (OQ-057).
--   Publication is still blocked only by the conflict report, where
--   `workload_is_hard` decides whether an overload is blocking.
--
--   Non-teaching hours may change while the department's record is a draft or
--   was rejected, and are frozen once submitted (OQ-055).
-- ===========================================================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'workload_status') then
    create type public.workload_status as enum ('draft', 'submitted', 'approved', 'rejected');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Limits
--   One override per faculty and one per lecturer; the institution default is
--   `institution_settings.default_max_contact_hours`.
-- ---------------------------------------------------------------------------
create table if not exists public.workload_limits (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  faculty_id uuid,
  lecturer_id uuid,
  max_contact_hours numeric(5, 1) not null
    check (max_contact_hours > 0 and max_contact_hours <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workload_limits_tenant_key unique (institution_id, id),
  constraint workload_limits_one_scope check (num_nonnulls(faculty_id, lecturer_id) = 1),
  constraint workload_limits_faculty_same_tenant
    foreign key (institution_id, faculty_id)
    references public.faculties (institution_id, id) on delete cascade,
  constraint workload_limits_lecturer_same_tenant
    foreign key (institution_id, lecturer_id)
    references public.lecturers (institution_id, id) on delete cascade
);

create unique index if not exists workload_limits_faculty_unique
  on public.workload_limits (institution_id, faculty_id) where faculty_id is not null;
create unique index if not exists workload_limits_lecturer_unique
  on public.workload_limits (institution_id, lecturer_id) where lecturer_id is not null;

drop trigger if exists workload_limits_set_updated_at on public.workload_limits;
create trigger workload_limits_set_updated_at
  before update on public.workload_limits
  for each row execute function public.set_updated_at();

-- The effective limit for a lecturer: own override, then their faculty's,
-- then the institution default.
create or replace function public.resolve_workload_limit(
  p_institution uuid,
  p_lecturer uuid
)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select wl.max_contact_hours
       from public.workload_limits wl
      where wl.institution_id = p_institution
        and wl.lecturer_id = p_lecturer),
    (select wl.max_contact_hours
       from public.workload_limits wl
       join public.lecturers l
         on l.institution_id = wl.institution_id
        and l.department_id is not null
       join public.departments d
         on d.id = l.department_id
        and d.institution_id = l.institution_id
      where wl.institution_id = p_institution
        and wl.faculty_id = d.faculty_id
        and l.id = p_lecturer),
    (select s.default_max_contact_hours::numeric
       from public.institution_settings s
      where s.institution_id = p_institution),
    20
  );
$$;

-- ---------------------------------------------------------------------------
-- Workload rows
--   `contact_hours`, `limit_hours` and `teaching_weeks` are captured when the
--   department submits. Before that the page computes them live; after that
--   they describe exactly what was accepted.
-- ---------------------------------------------------------------------------
create table if not exists public.lecturer_workloads (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  semester_id uuid not null,
  department_id uuid not null,
  lecturer_id uuid not null,
  non_teaching_hours numeric(6, 1) not null default 0
    check (non_teaching_hours >= 0 and non_teaching_hours <= 400),
  contact_hours numeric(6, 1) not null default 0 check (contact_hours >= 0),
  limit_hours numeric(5, 1) not null default 20 check (limit_hours > 0),
  teaching_weeks smallint not null default 0 check (teaching_weeks >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lecturer_workloads_unique unique (semester_id, lecturer_id),
  constraint lecturer_workloads_tenant_key unique (institution_id, id),
  constraint lecturer_workloads_semester_same_tenant
    foreign key (institution_id, semester_id)
    references public.semesters (institution_id, id) on delete cascade,
  constraint lecturer_workloads_department_same_tenant
    foreign key (institution_id, department_id)
    references public.departments (institution_id, id),
  constraint lecturer_workloads_lecturer_same_tenant
    foreign key (institution_id, lecturer_id)
    references public.lecturers (institution_id, id) on delete cascade
);

create index if not exists lecturer_workloads_department_idx
  on public.lecturer_workloads (institution_id, semester_id, department_id);

drop trigger if exists lecturer_workloads_set_updated_at on public.lecturer_workloads;
create trigger lecturer_workloads_set_updated_at
  before update on public.lecturer_workloads
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Submissions
--   One per department and semester. `snapshot` keeps the approved figures so
--   a later timetable change does not rewrite an accepted report.
-- ---------------------------------------------------------------------------
create table if not exists public.workload_submissions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  semester_id uuid not null,
  department_id uuid not null,
  status public.workload_status not null default 'draft',
  snapshot jsonb not null default '[]'::jsonb,
  submitted_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workload_submissions_unique unique (semester_id, department_id),
  constraint workload_submissions_tenant_key unique (institution_id, id),
  constraint workload_submissions_semester_same_tenant
    foreign key (institution_id, semester_id)
    references public.semesters (institution_id, id) on delete cascade,
  constraint workload_submissions_department_same_tenant
    foreign key (institution_id, department_id)
    references public.departments (institution_id, id),
  constraint workload_submissions_note check (
    status <> 'rejected' or (review_note is not null and btrim(review_note) <> '')
  )
);

create index if not exists workload_submissions_semester_idx
  on public.workload_submissions (institution_id, semester_id, status);

drop trigger if exists workload_submissions_set_updated_at on public.workload_submissions;
create trigger workload_submissions_set_updated_at
  before update on public.workload_submissions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Authorisation helpers
--   `manage_workload` covers institution, faculty and department admins, each
--   narrowed to their own scope. Lecturers read their own row separately.
-- ---------------------------------------------------------------------------
create or replace function public.auth_can_manage_workload(
  p_institution uuid,
  p_department uuid default null,
  p_faculty uuid default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role public.membership_role := public.auth_role(p_institution);
begin
  if v_role not in ('institution_admin', 'faculty_admin', 'department_admin') then
    return false;
  end if;

  if p_department is not null then
    return public.can_manage_academic_unit(
      p_institution,
      (select d.faculty_id from public.departments d
        where d.id = p_department and d.institution_id = p_institution),
      p_department
    );
  end if;

  if p_faculty is not null then
    return public.can_manage_academic_unit(p_institution, p_faculty, null);
  end if;

  return v_role in ('institution_admin', 'faculty_admin');
end;
$$;

-- Only the Institution Admin signs off a department's workload (FR-WL-004).
create or replace function public.auth_can_review_workload(p_institution uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.auth_role(p_institution) = 'institution_admin';
$$;

create or replace function public.auth_lecturer_id(p_institution uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.lecturers
  where institution_id = p_institution
    and user_id = (select auth.uid())
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Commands
-- ---------------------------------------------------------------------------

-- The department's record may only be edited while it is a draft or was sent
-- back. Once submitted it is with the approver; once approved it is final.
create or replace function public.assert_workload_editable(
  p_institution uuid,
  p_semester uuid,
  p_department uuid
)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_status public.workload_status;
begin
  select status into v_status
    from public.workload_submissions
   where semester_id = p_semester
     and department_id = p_department;

  if v_status in ('submitted') then
    raise exception using
      errcode = 'P0001',
      message = 'This workload has been submitted for approval and can no longer be edited.';
  end if;

  if v_status = 'approved' then
    raise exception using
      errcode = 'P0001',
      message = 'This workload was approved and is now a fixed record.';
  end if;
end;
$$;

create or replace function public.save_non_teaching_hours(
  p_semester uuid,
  p_lecturer uuid,
  p_hours numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lecturer public.lecturers;
  v_semester public.semesters;
begin
  select * into v_semester from public.semesters
   where id = p_semester and archived_at is null;
  if not found then
    raise exception using errcode = 'P0001', message = 'That semester no longer exists.';
  end if;

  select * into v_lecturer from public.lecturers
   where id = p_lecturer and institution_id = v_semester.institution_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'That lecturer is not in this institution.';
  end if;

  if not public.auth_can_manage_workload(v_semester.institution_id, v_lecturer.department_id, null) then
    raise exception using errcode = '42501', message = 'Your role cannot change workload in this department.';
  end if;

  perform public.assert_workload_editable(v_semester.institution_id, p_semester, v_lecturer.department_id);

  if p_hours is null or p_hours < 0 or p_hours > 400 then
    raise exception using
      errcode = 'P0001',
      message = 'Non-teaching hours must be between 0 and 400 for the semester.';
  end if;

  insert into public.lecturer_workloads (
    institution_id, semester_id, department_id, lecturer_id,
    non_teaching_hours, limit_hours
  ) values (
    v_semester.institution_id, p_semester, v_lecturer.department_id, p_lecturer,
    round(p_hours, 1), public.resolve_workload_limit(v_semester.institution_id, p_lecturer)
  )
  on conflict (semester_id, lecturer_id) do update
    set non_teaching_hours = excluded.non_teaching_hours;

  insert into public.workload_submissions (institution_id, semester_id, department_id)
  values (v_semester.institution_id, p_semester, v_lecturer.department_id)
  on conflict (semester_id, department_id) do nothing;
end;
$$;

-- Department Admin submits the department's figures. Rows are passed in from
-- the server, which computed them from the live published version; the
-- function checks that exactly the department's active lecturers are covered.
create or replace function public.submit_workload(
  p_semester uuid,
  p_department uuid,
  p_rows jsonb
)
returns public.workload_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_semester public.semesters;
  v_submission public.workload_submissions;
  v_row record;
  v_active integer;
  v_supplied integer;
begin
  select * into v_semester from public.semesters
   where id = p_semester and archived_at is null;
  if not found then
    raise exception using errcode = 'P0001', message = 'That semester no longer exists.';
  end if;

  if p_department is null or not exists (
    select 1 from public.departments d
     where d.id = p_department
       and d.institution_id = v_semester.institution_id
       and d.archived_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'Choose a department in this institution.';
  end if;

  if not public.auth_can_manage_workload(v_semester.institution_id, p_department, null) then
    raise exception using errcode = '42501', message = 'Your role cannot submit workload for that department.';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception using errcode = 'P0001', message = 'A workload submission needs its lecturer rows.';
  end if;

  select count(*) into v_active
    from public.lecturers
   where institution_id = v_semester.institution_id
     and department_id = p_department
     and archived_at is null
     and status = 'active';

  select count(distinct (r ->> 'lecturer_id')::uuid) into v_supplied
    from jsonb_array_elements(p_rows) as r;

  if v_active <> v_supplied then
    raise exception using
      errcode = 'P0001',
      message = 'Reload the page: the department''s list of active lecturers has changed.';
  end if;

  select * into v_submission
    from public.workload_submissions
   where semester_id = p_semester and department_id = p_department
   for update;

  if found and v_submission.status = 'approved' then
    raise exception using errcode = 'P0001', message = 'This workload was approved and cannot be submitted again.';
  end if;

  if found and v_submission.status = 'submitted' then
    raise exception using errcode = 'P0001', message = 'This workload is already awaiting approval.';
  end if;

  for v_row in
    select * from jsonb_to_recordset(p_rows) as x(
      lecturer_id uuid, contact_hours numeric, non_teaching_hours numeric,
      limit_hours numeric, teaching_weeks smallint
    )
  loop
    if not exists (
      select 1 from public.lecturers l
       where l.id = v_row.lecturer_id
         and l.institution_id = v_semester.institution_id
         and l.department_id = p_department
         and l.archived_at is null
    ) then
      raise exception using
        errcode = 'P0001',
        message = 'A submitted row belongs to a lecturer outside this department.';
    end if;

    if v_row.contact_hours is null or v_row.contact_hours < 0
       or v_row.non_teaching_hours is null or v_row.non_teaching_hours < 0
       or v_row.limit_hours is null or v_row.limit_hours <= 0
       or v_row.teaching_weeks is null or v_row.teaching_weeks < 0 then
      raise exception using errcode = 'P0001', message = 'Workload hours must be zero or more.';
    end if;

    insert into public.lecturer_workloads (
      institution_id, semester_id, department_id, lecturer_id,
      contact_hours, non_teaching_hours, limit_hours, teaching_weeks
    ) values (
      v_semester.institution_id, p_semester, p_department, v_row.lecturer_id,
      round(v_row.contact_hours, 1), round(v_row.non_teaching_hours, 1),
      round(v_row.limit_hours, 1), v_row.teaching_weeks
    )
    on conflict (semester_id, lecturer_id) do update
      set contact_hours = excluded.contact_hours,
          non_teaching_hours = excluded.non_teaching_hours,
          limit_hours = excluded.limit_hours,
          teaching_weeks = excluded.teaching_weeks;
  end loop;

  insert into public.workload_submissions (
    institution_id, semester_id, department_id, status,
    submitted_by, submitted_at, reviewed_by, reviewed_at, review_note, snapshot
  ) values (
    v_semester.institution_id, p_semester, p_department, 'submitted',
    auth.uid(), now(), null, null, null, '[]'::jsonb
  )
  on conflict (semester_id, department_id) do update
    set status = 'submitted',
        submitted_by = auth.uid(),
        submitted_at = now(),
        reviewed_by = null,
        reviewed_at = null,
        review_note = null,
        snapshot = '[]'::jsonb;

  return 'submitted';
end;
$$;

create or replace function public.review_workload(
  p_semester uuid,
  p_department uuid,
  p_approve boolean,
  p_note text
)
returns public.workload_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_submission public.workload_submissions;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
	v_snapshot jsonb;
begin
  select * into v_submission
    from public.workload_submissions
   where semester_id = p_semester and department_id = p_department
   for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'No workload has been submitted for that department.';
  end if;

  if not public.auth_can_review_workload(v_submission.institution_id) then
    raise exception using errcode = '42501', message = 'Only an Institution Admin can review workload.';
  end if;

  if v_submission.status <> 'submitted' then
    raise exception using errcode = 'P0001', message = 'That workload is not awaiting approval.';
  end if;

  if not p_approve and v_note is null then
    raise exception using
      errcode = 'P0001',
      message = 'Give a reason when you send a workload back.';
  end if;

  if p_approve then
    select coalesce(jsonb_agg(to_jsonb(w) order by w.lecturer_id), '[]'::jsonb)
      into v_snapshot
      from public.lecturer_workloads w
     where w.semester_id = p_semester
       and w.department_id = p_department;
  else
    v_snapshot := '[]'::jsonb;
  end if;

  update public.workload_submissions
     set status = case when p_approve then 'approved'::public.workload_status else 'rejected'::public.workload_status end,
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         review_note = left(v_note, 500),
         snapshot = v_snapshot
   where id = v_submission.id;

  return case when p_approve then 'approved'::public.workload_status else 'rejected'::public.workload_status end;
end;
$$;

-- Institution Admin may set every limit; a Faculty Admin may set their own
-- faculty's default and the limits of lecturers inside it. A null value
-- removes the override.
create or replace function public.set_workload_limit(
  p_institution uuid,
  p_faculty uuid,
  p_lecturer uuid,
  p_max_hours numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.membership_role := public.auth_role(p_institution);
  v_faculty uuid := p_faculty;
begin
  if v_role not in ('institution_admin', 'faculty_admin') then
    raise exception using errcode = '42501', message = 'Your role cannot change workload limits.';
  end if;

  if num_nonnulls(p_faculty, p_lecturer) <> 1 then
    raise exception using errcode = 'P0001', message = 'Set either a faculty or a lecturer limit.';
  end if;

  if p_lecturer is not null then
    select d.faculty_id into v_faculty
      from public.lecturers l
      join public.departments d on d.id = l.department_id
     where l.id = p_lecturer
       and l.institution_id = p_institution;

    if not found then
      raise exception using errcode = 'P0001', message = 'That lecturer is not in this institution.';
    end if;
  end if;

  if not public.can_manage_academic_unit(p_institution, v_faculty, null) then
    raise exception using errcode = '42501', message = 'Your role cannot change limits for that scope.';
  end if;

  if p_max_hours is null then
    delete from public.workload_limits
     where institution_id = p_institution
       and faculty_id is not distinct from p_faculty
       and lecturer_id is not distinct from p_lecturer;
    return;
  end if;

  if p_max_hours <= 0 or p_max_hours > 60 then
    raise exception using errcode = 'P0001', message = 'A workload limit must be greater than 0 and at most 60 hours.';
  end if;

  if p_faculty is not null then
    insert into public.workload_limits (institution_id, faculty_id, lecturer_id, max_contact_hours)
    values (p_institution, p_faculty, null, round(p_max_hours, 1))
    on conflict (institution_id, faculty_id) where faculty_id is not null
      do update set max_contact_hours = excluded.max_contact_hours;
  else
    insert into public.workload_limits (institution_id, faculty_id, lecturer_id, max_contact_hours)
    values (p_institution, null, p_lecturer, round(p_max_hours, 1))
    on conflict (institution_id, lecturer_id) where lecturer_id is not null
      do update set max_contact_hours = excluded.max_contact_hours;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Activity
-- ---------------------------------------------------------------------------
create or replace function public.log_workload_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.institution_activity (institution_id, actor_id, action, summary, metadata)
  values (
    new.institution_id,
    auth.uid(),
    'workload.' || new.status,
    'Workload ' || new.status,
    jsonb_build_object(
      'semester_id', new.semester_id,
      'department_id', new.department_id,
      'status', new.status
    )
  );
  return new;
end;
$$;

drop trigger if exists workload_submissions_log_event on public.workload_submissions;
create trigger workload_submissions_log_event
  after insert or update of status on public.workload_submissions
  for each row execute function public.log_workload_event();

-- ---------------------------------------------------------------------------
-- RLS and privileges
--   Rows are readable by the administrators who own the scope. All writes go
--   through the functions above, which check state and scope.
-- ---------------------------------------------------------------------------
alter table public.workload_limits enable row level security;
alter table public.lecturer_workloads enable row level security;
alter table public.workload_submissions enable row level security;

drop policy if exists workload_limits_select on public.workload_limits;
create policy workload_limits_select on public.workload_limits
  for select using (
    institution_id in (select * from public.auth_institution_ids())
    and (
      public.auth_can_manage_workload(institution_id, null, faculty_id)
      or lecturer_id = public.auth_lecturer_id(institution_id)
    )
  );

drop policy if exists lecturer_workloads_select on public.lecturer_workloads;
create policy lecturer_workloads_select on public.lecturer_workloads
  for select using (
    institution_id in (select * from public.auth_institution_ids())
    and (
      public.auth_can_manage_workload(institution_id, department_id, null)
      or lecturer_id = public.auth_lecturer_id(institution_id)
    )
  );

drop policy if exists workload_submissions_select on public.workload_submissions;
create policy workload_submissions_select on public.workload_submissions
  for select using (
    institution_id in (select * from public.auth_institution_ids())
    and public.auth_can_manage_workload(institution_id, department_id, null)
  );

revoke all on public.workload_limits from anon, authenticated;
revoke all on public.lecturer_workloads from anon, authenticated;
revoke all on public.workload_submissions from anon, authenticated;

grant select on public.workload_limits to authenticated;
grant select on public.lecturer_workloads to authenticated;
grant select on public.workload_submissions to authenticated;

revoke all on function public.resolve_workload_limit(uuid, uuid) from public;
revoke all on function public.auth_can_manage_workload(uuid, uuid, uuid) from public;
revoke all on function public.auth_can_review_workload(uuid) from public;
revoke all on function public.auth_lecturer_id(uuid) from public;
revoke all on function public.assert_workload_editable(uuid, uuid, uuid) from public;
revoke all on function public.save_non_teaching_hours(uuid, uuid, numeric) from public;
revoke all on function public.submit_workload(uuid, uuid, jsonb) from public;
revoke all on function public.review_workload(uuid, uuid, boolean, text) from public;
revoke all on function public.set_workload_limit(uuid, uuid, uuid, numeric) from public;

grant execute on function public.resolve_workload_limit(uuid, uuid) to authenticated;
grant execute on function public.auth_can_manage_workload(uuid, uuid, uuid) to authenticated;
grant execute on function public.auth_can_review_workload(uuid) to authenticated;
grant execute on function public.auth_lecturer_id(uuid) to authenticated;
grant execute on function public.save_non_teaching_hours(uuid, uuid, numeric) to authenticated;
grant execute on function public.submit_workload(uuid, uuid, jsonb) to authenticated;
grant execute on function public.review_workload(uuid, uuid, boolean, text) to authenticated;
grant execute on function public.set_workload_limit(uuid, uuid, uuid, numeric) to authenticated;

comment on table public.workload_limits is
  'Faculty and lecturer overrides for the weekly contact-hour limit. The institution default lives in institution_settings (OQ-053).';
comment on table public.lecturer_workloads is
  'Per-semester lecturer workload: manually entered non-teaching hours and the contact hours, limit and teaching weeks captured at submission (FR-WL-001/002).';
comment on table public.workload_submissions is
  'One approval record per department and semester (FR-WL-004). Approval snapshots the accepted figures; rejection carries a reason (OQ-056).';
comment on column public.lecturer_workloads.contact_hours is
  'Semester contact hours derived from the live published timetable: each weekly entry counts once per teaching occurrence of its weekday, holidays excluded (OQ-052).';
comment on column public.workload_submissions.snapshot is
  'The lecturer rows as approved, so a later timetable change cannot rewrite an accepted report.';
