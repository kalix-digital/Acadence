-- Phase 7 — conflict detection
--
-- Design notes:
--   * Severity is fixed per check in the engine, with one documented choice
--     left to each institution: room suitability and weekly lecturer workload
--     may be raised from warning to blocking (FR-CONF-005). Overlaps,
--     capacity, availability, working hours, exam-period occurrences and
--     archived references are always hard, so no setting can publish a
--     double-booked timetable.
--   * Lecturer unavailability needs data, so this migration adds
--     `lecturer_availability`: weekly windows per lecturer per semester,
--     mirroring `room_availability`. A lecturer with no window in a semester
--     is treated as unconstrained; once windows exist, an entry outside them
--     is a hard conflict.
--   * Publication already builds the new version in one transaction. This
--     migration adds a per-semester advisory lock to that transaction, so two
--     simultaneous publications for one semester are serialised rather than
--     racing on the live version. The exclusion constraints remain the final
--     guard against overlapping published rows.
--   * The full conflict report is stored in `timetable_versions.validation_report`
--     by the caller at publication time, which gives every version an
--     immutable report snapshot (FR-CONF-010). Drafts are recomputed live.

-- ---------------------------------------------------------------------------
-- Institution conflict policy
--   Only these two checks are configurable, and the engine's documented
--   defaults are both "warning".
-- ---------------------------------------------------------------------------
alter table public.institution_settings
  add column if not exists suitability_is_hard boolean not null default false,
  add column if not exists workload_is_hard boolean not null default false;

comment on column public.institution_settings.suitability_is_hard is
  'When true, a room type or feature mismatch blocks publication instead of warning (FR-CONF-005).';
comment on column public.institution_settings.workload_is_hard is
  'When true, exceeding default_max_contact_hours blocks publication instead of warning (FR-CONF-005).';

-- ---------------------------------------------------------------------------
-- Lecturer availability
--   Weekly windows per lecturer per semester. Windows of one lecturer may not
--   overlap on the same day, so "is this lecturer available then?" has one
--   answer. Archived windows release their slot.
-- ---------------------------------------------------------------------------
create table if not exists public.lecturer_availability (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  lecturer_id uuid not null,
  semester_id uuid not null,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  opens_at time not null,
  closes_at time not null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lecturer_availability_tenant_key unique (institution_id, id),
  constraint lecturer_availability_window check (closes_at > opens_at),
  constraint lecturer_availability_lecturer_same_tenant
    foreign key (institution_id, lecturer_id)
    references public.lecturers (institution_id, id) on delete cascade,
  constraint lecturer_availability_semester_same_tenant
    foreign key (institution_id, semester_id)
    references public.semesters (institution_id, id) on delete cascade
);

alter table public.lecturer_availability
  add constraint lecturer_availability_no_overlap
  exclude using gist (
    institution_id with =,
    lecturer_id with =,
    semester_id with =,
    day_of_week with =,
    public.timerange(opens_at, closes_at) with &&
  ) where (archived_at is null);

create index if not exists lecturer_availability_lecturer_idx
  on public.lecturer_availability (lecturer_id, semester_id, day_of_week);
create index if not exists lecturer_availability_semester_idx
  on public.lecturer_availability (semester_id);

drop trigger if exists lecturer_availability_set_updated_at on public.lecturer_availability;
create trigger lecturer_availability_set_updated_at
  before update on public.lecturer_availability
  for each row execute function public.set_updated_at();

alter table public.lecturer_availability enable row level security;

-- Read: any active member of the institution (views and the lecturer's own
-- personal timetable need it). Write: timetable managers scoped to the
-- lecturer's department or faculty.
drop policy if exists lecturer_availability_select on public.lecturer_availability;
create policy lecturer_availability_select on public.lecturer_availability
  for select to authenticated
  using (public.is_platform_admin() or institution_id in (select public.auth_institution_ids()));

drop policy if exists lecturer_availability_insert on public.lecturer_availability;
create policy lecturer_availability_insert on public.lecturer_availability
  for insert to authenticated
  with check (
    public.is_platform_admin()
    or exists (
      select 1
      from public.lecturers l
      join public.departments d
        on d.institution_id = l.institution_id and d.id = l.department_id
      where l.institution_id = lecturer_availability.institution_id
        and l.id = lecturer_availability.lecturer_id
        and public.auth_can_manage_timetables(l.institution_id, l.department_id, d.faculty_id)
    )
  );

drop policy if exists lecturer_availability_update on public.lecturer_availability;
create policy lecturer_availability_update on public.lecturer_availability
  for update to authenticated
  using (
    public.is_platform_admin()
    or exists (
      select 1
      from public.lecturers l
      join public.departments d
        on d.institution_id = l.institution_id and d.id = l.department_id
      where l.institution_id = lecturer_availability.institution_id
        and l.id = lecturer_availability.lecturer_id
        and public.auth_can_manage_timetables(l.institution_id, l.department_id, d.faculty_id)
    )
  )
  with check (
    public.is_platform_admin()
    or exists (
      select 1
      from public.lecturers l
      join public.departments d
        on d.institution_id = l.institution_id and d.id = l.department_id
      where l.institution_id = lecturer_availability.institution_id
        and l.id = lecturer_availability.lecturer_id
        and public.auth_can_manage_timetables(l.institution_id, l.department_id, d.faculty_id)
    )
  );

revoke all on public.lecturer_availability from anon;
grant select, insert, update on public.lecturer_availability to authenticated;

-- ---------------------------------------------------------------------------
-- Publication: serialise per semester
--   The advisory lock is taken as early as possible and held until the
--   transaction ends, so version numbers, the live-version swap and the entry
--   copy cannot interleave. `pg_advisory_xact_lock` releases on commit or
--   rollback, including the rollback of a failed publication.
-- ---------------------------------------------------------------------------
create or replace function public.publish_timetable_draft_internal(
  p_draft_id uuid,
  p_publisher uuid,
  p_change_summary text,
  p_report jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_draft public.timetable_drafts;
  v_previous public.timetable_versions;
  v_version_id uuid;
  v_number integer;
  v_summary text;
begin
  select * into v_draft
    from public.timetable_drafts
   where id = p_draft_id
   for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'That timetable draft no longer exists.';
  end if;

  -- One publisher at a time per semester (FR-CONF-008). The lock key is the
  -- semester id, so publications of different semesters still run in parallel.
  perform pg_advisory_xact_lock(hashtextextended(v_draft.semester_id::text, 0));

  if v_draft.archived_at is not null or v_draft.status = 'archived' then
    raise exception using
      errcode = 'P0001',
      message = 'An archived draft cannot be published.';
  end if;

  select * into v_previous
    from public.timetable_versions
   where semester_id = v_draft.semester_id
     and status = 'published'
   for update;

  select coalesce(max(version_no), 0) + 1
    into v_number
    from public.timetable_versions
   where semester_id = v_draft.semester_id;

  v_summary := left(coalesce(nullif(btrim(p_change_summary), ''), 'Published timetable'), 300);

  -- The live-version index allows one `published` row per semester, so the
  -- outgoing version is retired inside the same transaction. A failure below
  -- rolls this update back with everything else.
  if v_previous.id is not null then
    update public.timetable_versions
       set status = 'superseded', updated_at = now()
     where id = v_previous.id;
  end if;

  insert into public.timetable_versions (
    institution_id, semester_id, draft_id, version_no, status,
    change_summary, validation_report, published_at, published_by
  ) values (
    v_draft.institution_id, v_draft.semester_id, v_draft.id, v_number, 'published',
    v_summary, coalesce(p_report, '{}'::jsonb), now(), p_publisher
  )
  returning id into v_version_id;

  if v_previous.id is not null then
    insert into public.timetable_entries (
      institution_id, version_id, department_id, offering_id, lecturer_id,
      room_id, group_id, day_of_week, starts_at, ends_at, is_fixed, notes
    )
    select
      e.institution_id, v_version_id, e.department_id, e.offering_id, e.lecturer_id,
      e.room_id, e.group_id, e.day_of_week, e.starts_at, e.ends_at, e.is_fixed, e.notes
    from public.timetable_entries e
    where e.version_id = v_previous.id
      and (
        case
          when v_draft.department_id is not null
            then e.department_id is distinct from v_draft.department_id
          when v_draft.faculty_id is not null
            then not exists (
              select 1 from public.departments d
              where d.id = e.department_id and d.faculty_id = v_draft.faculty_id
            )
          else false
        end
      );
  end if;

  insert into public.timetable_entries (
    institution_id, version_id, department_id, offering_id, lecturer_id,
    room_id, group_id, day_of_week, starts_at, ends_at, is_fixed, notes
  )
  select
    e.institution_id, v_version_id, e.department_id, e.offering_id, e.lecturer_id,
    e.room_id, e.group_id, e.day_of_week, e.starts_at, e.ends_at, e.is_fixed, e.notes
  from public.timetable_entries e
  where e.draft_id = v_draft.id;

  return v_version_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Change-request approval: validated, then published with its report
--   Approving a request publishes a new live version, so it must run the same
--   checks as a normal publication (FR-CONF-007). The caller scores the exact
--   version the approval would create and passes the report in; the function
--   refuses an approval without one, so no path can publish unchecked, and
--   stores it on the new version as its immutable snapshot (FR-CONF-010).
--   `p_expected_version` pins the live version the report was scored against:
--   if another publication lands in between, the approval is refused instead
--   of silently reverting that work.
-- ---------------------------------------------------------------------------
drop function if exists public.review_timetable_change_request(uuid, boolean, text);

create or replace function public.review_timetable_change_request(
  p_request_id uuid,
  p_approve boolean,
  p_note text default null,
  p_report jsonb default '{}'::jsonb,
  p_expected_version uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.timetable_change_requests;
  v_entry public.timetable_entries;
  v_live public.timetable_versions;
  v_draft uuid;
  v_version uuid;
  v_day smallint;
  v_start time;
  v_end time;
  v_room uuid;
  v_lecturer uuid;
begin
  select * into v_request
    from public.timetable_change_requests
   where id = p_request_id
   for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'That change request no longer exists.';
  end if;

  if v_request.status <> 'pending' then
    raise exception using errcode = 'P0001', message = 'That change request has already been reviewed.';
  end if;

  select * into v_entry from public.timetable_entries where id = v_request.entry_id;
  select * into v_live from public.timetable_versions where id = v_entry.version_id;

  if v_live.status <> 'published' then
    raise exception using
      errcode = 'P0001',
      message = 'The timetable changed since this request was made. Ask for a new request.';
  end if;

  if not public.auth_can_manage_timetables(v_entry.institution_id, v_entry.department_id, null) then
    raise exception using
      errcode = '42501',
      message = 'Your role cannot review this change request.';
  end if;

  if not coalesce(p_approve, false) then
    update public.timetable_change_requests
       set status = 'rejected',
           reviewed_by = auth.uid(),
           reviewed_at = now(),
           review_note = left(nullif(btrim(coalesce(p_note, '')), ''), 300),
           updated_at = now()
     where id = p_request_id;
    return null;
  end if;

  -- The report must describe the live version that is being replaced.
  if p_expected_version is not null and p_expected_version <> v_live.id then
    raise exception using
      errcode = 'P0001',
      message = 'The timetable changed while this request was being reviewed. Review it again.';
  end if;

  -- The report must come from the conflict engine; an approval without one
  -- would publish a version that was never checked.
  if p_report is null
     or jsonb_typeof(p_report) <> 'object'
     or not (p_report ? 'conflicts') then
    raise exception using
      errcode = 'P0001',
      message = 'A change request can only be approved after its timetable has been checked for conflicts.';
  end if;

  v_day := coalesce((v_request.proposed ->> 'day_of_week')::smallint, v_entry.day_of_week);
  v_start := coalesce((v_request.proposed ->> 'starts_at')::time, v_entry.starts_at);
  v_end := coalesce((v_request.proposed ->> 'ends_at')::time, v_entry.ends_at);
  v_room := coalesce(nullif(v_request.proposed ->> 'room_id', '')::uuid, v_entry.room_id);
  v_lecturer := coalesce(nullif(v_request.proposed ->> 'lecturer_id', '')::uuid, v_entry.lecturer_id);

  insert into public.timetable_drafts (
    institution_id, semester_id, department_id, title, status, created_by
  ) values (
    v_entry.institution_id, v_live.semester_id, v_entry.department_id,
    'Change ' || left(v_request.id::text, 8), 'draft', auth.uid()
  )
  returning id into v_draft;

  insert into public.timetable_entries (
    institution_id, draft_id, department_id, offering_id, lecturer_id,
    room_id, group_id, day_of_week, starts_at, ends_at, is_fixed, notes
  )
  select
    e.institution_id, v_draft, e.department_id, e.offering_id,
    case when e.id = v_entry.id then v_lecturer else e.lecturer_id end,
    case when e.id = v_entry.id then v_room else e.room_id end,
    e.group_id,
    case when e.id = v_entry.id then v_day else e.day_of_week end,
    case when e.id = v_entry.id then v_start else e.starts_at end,
    case when e.id = v_entry.id then v_end else e.ends_at end,
    e.is_fixed, e.notes
  from public.timetable_entries e
  where e.version_id = v_live.id
    and e.department_id = v_entry.department_id;

  v_version := public.publish_timetable_draft_internal(
    v_draft,
    auth.uid(),
    'Change request: ' || left(v_request.reason, 250),
    coalesce(p_report, '{}'::jsonb) || jsonb_build_object('change_request', v_request.id)
  );

  -- The internal draft is a record of the change, not an active workspace.
  update public.timetable_drafts
     set status = 'archived', archived_at = now(), updated_at = now()
   where id = v_draft;

  update public.timetable_change_requests
     set status = 'approved',
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         review_note = left(nullif(btrim(coalesce(p_note, '')), ''), 300),
         created_version_id = v_version,
         updated_at = now()
   where id = p_request_id;

  return v_version;
end;
$$;

revoke all on function public.review_timetable_change_request(uuid, boolean, text, jsonb, uuid) from public;
grant execute on function public.review_timetable_change_request(uuid, boolean, text, jsonb, uuid) to authenticated;
