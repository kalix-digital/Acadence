-- ===========================================================================
-- Phase 8 — intelligent timetable generation
--
--   A generation run is one attempt to schedule every offering in a scope for
--   one semester (OQ-045 … OQ-051):
--
--   * `scheduling_runs` keeps the input snapshot, the seed and the engine
--     version, so a run can be inspected and replayed exactly. Those columns
--     are protected by a trigger: a run is never rewritten, only advanced
--     through its status.
--   * The run is queued as `running` and driven in resumable chunks. Each
--     chunk stores its progress and partial state, so a long semester reports
--     progress and can be cancelled without a separate worker (OQ-046).
--   * `complete_scheduling_run` creates a *new draft* in the run's scope and
--     inserts the result, never a published version (OQ-047). The conflict
--     engine still scores the draft before publication, as in Phase 7.
--   * The unplaced offering list is stored on the run. While an offering from
--     that list has no entry in the generated draft, publication refuses, so
--     an unsatisfiable run produces a partial draft that can be completed by
--     hand but cannot be published as-is (OQ-048).
--   * Entries are written through the Phase 6 validation trigger, so a
--     generated entry obeys the same semester, scope and reference rules as a
--     hand-edited one, and the exclusion constraints reject any overlap the
--     engine missed.
-- ===========================================================================

do $$
begin
  create type public.scheduling_run_status as enum
    ('queued', 'running', 'completed', 'failed', 'cancelled');
exception
  when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- Runs
--   `input` holds the full SchedulingInput the engine read (offerings, rooms,
--   availability, fixed entries, settings). `state` is the resumable chunk
--   checkpoint. `result` and `unplaced` are the final output.
-- ---------------------------------------------------------------------------
create table if not exists public.scheduling_runs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  semester_id uuid not null,
  department_id uuid,
  faculty_id uuid,
  status public.scheduling_run_status not null default 'queued',
  seed bigint not null check (seed >= 0),
  engine_version text not null check (char_length(engine_version) between 1 and 40),
  input jsonb not null default '{}'::jsonb,
  state jsonb not null default '{}'::jsonb,
  result jsonb,
  unplaced jsonb not null default '[]'::jsonb,
  progress smallint not null default 0 check (progress between 0 and 100),
  draft_id uuid,
  created_by uuid references auth.users (id) on delete set null,
  cancel_requested boolean not null default false,
  error text check (error is null or char_length(error) <= 500),
  started_at timestamptz,
  completed_at timestamptz,
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scheduling_runs_tenant_key unique (institution_id, id),
  -- At most one scope. Both null means an institution-wide run.
  constraint scheduling_runs_scope check (not (department_id is not null and faculty_id is not null)),
  constraint scheduling_runs_semester_same_tenant
    foreign key (institution_id, semester_id)
    references public.semesters (institution_id, id) on delete cascade,
  constraint scheduling_runs_department_same_tenant
    foreign key (institution_id, department_id)
    references public.departments (institution_id, id),
  constraint scheduling_runs_faculty_same_tenant
    foreign key (institution_id, faculty_id)
    references public.faculties (institution_id, id),
  constraint scheduling_runs_draft_same_tenant
    foreign key (institution_id, draft_id)
    references public.timetable_drafts (institution_id, id)
);

create index if not exists scheduling_runs_institution_idx
  on public.scheduling_runs (institution_id, semester_id, created_at desc);
create index if not exists scheduling_runs_draft_idx
  on public.scheduling_runs (draft_id) where draft_id is not null;

-- A run's determinism depends on its recorded input. Updates may move the run
-- through its lifecycle, but never change what was scheduled or with which
-- seed. A finished run is frozen entirely.
create or replace function public.protect_scheduling_run()
returns trigger
language plpgsql
as $$
begin
  if new.institution_id <> old.institution_id
     or new.semester_id <> old.semester_id
     or new.department_id is distinct from old.department_id
     or new.faculty_id is distinct from old.faculty_id
     or new.seed <> old.seed
     or new.engine_version <> old.engine_version
     or new.input is distinct from old.input
     or new.created_by is distinct from old.created_by then
    raise exception using
      errcode = 'P0001',
      message = 'A generation run records its input snapshot and cannot be rewritten. Start a new run.';
  end if;

  if old.status in ('completed', 'failed', 'cancelled') then
    if new.status is distinct from old.status
       or new.result is distinct from old.result
       or new.unplaced is distinct from old.unplaced then
      raise exception using
        errcode = 'P0001',
        message = 'This generation run has finished and cannot be changed. Start a new run.';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists scheduling_runs_protect on public.scheduling_runs;
create trigger scheduling_runs_protect
  before update on public.scheduling_runs
  for each row execute function public.protect_scheduling_run();

-- ---------------------------------------------------------------------------
-- Lifecycle
-- ---------------------------------------------------------------------------

-- Starting a run records the caller, the scope, the seed and the whole input
-- snapshot in one statement. The engine then advances it chunk by chunk.
create or replace function public.create_scheduling_run(
  p_semester uuid,
  p_department uuid,
  p_faculty uuid,
  p_seed bigint,
  p_engine_version text,
  p_input jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_semester public.semesters;
  v_run uuid;
begin
  select * into v_semester
    from public.semesters
   where id = p_semester and archived_at is null;

  if not found then
    raise exception using
      errcode = 'P0001',
      message = 'Choose a semester in this institution before generating.';
  end if;

  if p_department is not null and not exists (
    select 1 from public.departments d
    where d.id = p_department
      and d.institution_id = v_semester.institution_id
      and d.archived_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'Choose a department in this institution.';
  end if;

  if p_faculty is not null and not exists (
    select 1 from public.faculties f
    where f.id = p_faculty
      and f.institution_id = v_semester.institution_id
      and f.archived_at is null
  ) then
    raise exception using errcode = 'P0001', message = 'Choose a faculty in this institution.';
  end if;

  if not public.auth_can_manage_timetables(v_semester.institution_id, p_department, p_faculty) then
    raise exception using
      errcode = '42501',
      message = 'Your role cannot generate a timetable at that scope.';
  end if;

  if p_input is null or jsonb_typeof(p_input) <> 'object' then
    raise exception using errcode = 'P0001', message = 'A generation run needs its scheduling input.';
  end if;

  insert into public.scheduling_runs (
    institution_id, semester_id, department_id, faculty_id, status,
    seed, engine_version, input, progress, created_by, started_at
  ) values (
    v_semester.institution_id, v_semester.id, p_department, p_faculty, 'running',
    greatest(coalesce(p_seed, 0), 0), left(coalesce(nullif(btrim(p_engine_version), ''), 'unknown'), 40),
    p_input, 0, auth.uid(), now()
  )
  returning id into v_run;

  return v_run;
end;
$$;

-- A chunk checkpoint. Returns false when the caller asked to cancel, so the
-- driver stops without writing a partial draft.
create or replace function public.record_scheduling_progress(
  p_run_id uuid,
  p_progress integer,
  p_state jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run public.scheduling_runs;
begin
  select * into v_run from public.scheduling_runs where id = p_run_id for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'That generation run no longer exists.';
  end if;

  if not public.auth_can_manage_timetables(v_run.institution_id, v_run.department_id, v_run.faculty_id) then
    raise exception using errcode = '42501', message = 'Your role cannot drive this generation run.';
  end if;

  if v_run.status <> 'running' then
    return false;
  end if;

  if v_run.cancel_requested then
    return false;
  end if;

  update public.scheduling_runs
     set progress = greatest(v_run.progress, least(99, greatest(coalesce(p_progress, 0), 0))),
         state = coalesce(p_state, '{}'::jsonb),
         updated_at = now()
   where id = p_run_id;

  return true;
end;
$$;

create or replace function public.cancel_scheduling_run(p_run_id uuid)
returns public.scheduling_run_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run public.scheduling_runs;
begin
  select * into v_run from public.scheduling_runs where id = p_run_id for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'That generation run no longer exists.';
  end if;

  if not public.auth_can_manage_timetables(v_run.institution_id, v_run.department_id, v_run.faculty_id) then
    raise exception using errcode = '42501', message = 'Your role cannot cancel this generation run.';
  end if;

  if v_run.status in ('completed', 'failed', 'cancelled') then
    return v_run.status;
  end if;

  update public.scheduling_runs
     set cancel_requested = true,
         status = 'cancelled',
         completed_at = now(),
         duration_ms = case
           when started_at is null then null
           else greatest(0, (extract(epoch from (now() - started_at)) * 1000)::integer)
         end,
         updated_at = now()
   where id = p_run_id;

  return 'cancelled';
end;
$$;

-- Completing a run writes the result into a new draft. Entries go through the
-- Phase 6 validation trigger and the exclusion constraints, so a generated
-- draft is held to the same rules as one edited by hand.
create or replace function public.complete_scheduling_run(
  p_run_id uuid,
  p_result jsonb,
  p_unplaced jsonb,
  p_title text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run public.scheduling_runs;
  v_draft uuid;
  v_entries jsonb;
begin
  select * into v_run from public.scheduling_runs where id = p_run_id for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'That generation run no longer exists.';
  end if;

  if not public.auth_can_manage_timetables(v_run.institution_id, v_run.department_id, v_run.faculty_id) then
    raise exception using errcode = '42501', message = 'Your role cannot complete this generation run.';
  end if;

  if v_run.status <> 'running' or v_run.cancel_requested then
    raise exception using
      errcode = 'P0001',
      message = 'This generation run was cancelled or has already finished.';
  end if;

  if p_result is null or jsonb_typeof(p_result -> 'entries') is distinct from 'array' then
    raise exception using errcode = 'P0001', message = 'A generation result needs its entries.';
  end if;

  if p_unplaced is not null and jsonb_typeof(p_unplaced) is distinct from 'array' then
    raise exception using errcode = 'P0001', message = 'Unplaced offerings must be a list.';
  end if;

  insert into public.timetable_drafts (
    institution_id, semester_id, department_id, faculty_id, title, status, created_by
  ) values (
    v_run.institution_id, v_run.semester_id, v_run.department_id, v_run.faculty_id,
    left(coalesce(nullif(btrim(p_title), ''), 'Generated timetable'), 120),
    'draft', v_run.created_by
  )
  returning id into v_draft;

  v_entries := coalesce(p_result -> 'entries', '[]'::jsonb);

  insert into public.timetable_entries (
    institution_id, draft_id, offering_id, lecturer_id, room_id, group_id,
    day_of_week, starts_at, ends_at, is_fixed
  )
  select
    v_run.institution_id,
    v_draft,
    nullif(entry ->> 'offering_id', '')::uuid,
    nullif(entry ->> 'lecturer_id', '')::uuid,
    nullif(entry ->> 'room_id', '')::uuid,
    nullif(entry ->> 'group_id', '')::uuid,
    (entry ->> 'day_of_week')::smallint,
    (entry ->> 'starts_at')::time,
    (entry ->> 'ends_at')::time,
    coalesce((entry ->> 'is_fixed')::boolean, false)
  from jsonb_array_elements(v_entries) as entry;

  update public.scheduling_runs
     set status = 'completed',
         progress = 100,
         result = jsonb_set(coalesce(p_result, '{}'::jsonb), '{entries}', v_entries, true),
         unplaced = coalesce(p_unplaced, '[]'::jsonb),
         draft_id = v_draft,
         completed_at = now(),
         duration_ms = case
           when started_at is null then null
           else greatest(0, (extract(epoch from (now() - started_at)) * 1000)::integer)
         end,
         updated_at = now()
   where id = p_run_id;

  return v_draft;
end;
$$;

create or replace function public.fail_scheduling_run(p_run_id uuid, p_error text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run public.scheduling_runs;
begin
  select * into v_run from public.scheduling_runs where id = p_run_id for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'That generation run no longer exists.';
  end if;

  if not public.auth_can_manage_timetables(v_run.institution_id, v_run.department_id, v_run.faculty_id) then
    raise exception using errcode = '42501', message = 'Your role cannot change this generation run.';
  end if;

  if v_run.status <> 'running' then
    return;
  end if;

  update public.scheduling_runs
     set status = 'failed',
         error = left(coalesce(nullif(btrim(p_error), ''), 'Generation failed.'), 500),
         completed_at = now(),
         duration_ms = case
           when started_at is null then null
           else greatest(0, (extract(epoch from (now() - started_at)) * 1000)::integer)
         end,
         updated_at = now()
   where id = p_run_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Publication guard
--   A completed run with unplaced offerings produced a partial draft. The
--   draft becomes publishable once each unplaced offering has at least one
--   entry, whether the engine was run again or the gap was filled by hand.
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

  -- One publisher at a time per semester (FR-CONF-008).
  perform pg_advisory_xact_lock(hashtextextended(v_draft.semester_id::text, 0));

  if v_draft.archived_at is not null or v_draft.status = 'archived' then
    raise exception using
      errcode = 'P0001',
      message = 'An archived draft cannot be published.';
  end if;

  if exists (
    select 1
      from public.scheduling_runs r
      cross join lateral jsonb_array_elements(r.unplaced) as blocked
     where r.draft_id = p_draft_id
       and r.status = 'completed'
       and nullif(blocked ->> 'offering_id', '') is not null
       and not exists (
         select 1
           from public.timetable_entries e
          where e.draft_id = p_draft_id
            and e.offering_id = (blocked ->> 'offering_id')::uuid
       )
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'This draft was generated with offerings that could not be placed. Add a slot for each of them before publishing.';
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
-- Activity and RLS
-- ---------------------------------------------------------------------------
create or replace function public.log_scheduling_event()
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
    'scheduling.run.' || new.status,
    'Timetable generation ' || new.status,
    jsonb_build_object(
      'run_id', new.id,
      'semester_id', new.semester_id,
      'progress', new.progress,
      'unplaced', jsonb_array_length(coalesce(new.unplaced, '[]'::jsonb))
    )
  );
  return new;
end;
$$;

drop trigger if exists scheduling_runs_log_event on public.scheduling_runs;
create trigger scheduling_runs_log_event
  after insert or update of status on public.scheduling_runs
  for each row execute function public.log_scheduling_event();

alter table public.scheduling_runs enable row level security;

drop policy if exists scheduling_runs_select on public.scheduling_runs;
create policy scheduling_runs_select on public.scheduling_runs
  for select using (
    institution_id in (select * from public.auth_institution_ids())
    and public.auth_can_manage_timetables(institution_id, department_id, faculty_id)
  );

revoke all on public.scheduling_runs from anon, authenticated;
grant select on public.scheduling_runs to authenticated;

revoke all on function public.create_scheduling_run(uuid, uuid, uuid, bigint, text, jsonb) from public;
revoke all on function public.record_scheduling_progress(uuid, integer, jsonb) from public;
revoke all on function public.cancel_scheduling_run(uuid) from public;
revoke all on function public.complete_scheduling_run(uuid, jsonb, jsonb, text) from public;
revoke all on function public.fail_scheduling_run(uuid, text) from public;

grant execute on function public.create_scheduling_run(uuid, uuid, uuid, bigint, text, jsonb) to authenticated;
grant execute on function public.record_scheduling_progress(uuid, integer, jsonb) to authenticated;
grant execute on function public.cancel_scheduling_run(uuid) to authenticated;
grant execute on function public.complete_scheduling_run(uuid, jsonb, jsonb, text) to authenticated;
grant execute on function public.fail_scheduling_run(uuid, text) to authenticated;

comment on table public.scheduling_runs is
  'One timetable-generation attempt. Input, seed and engine version are immutable; result and unplaced offerings are stored for inspection and replay (FR-GEN-004).';
comment on column public.scheduling_runs.state is
  'Resumable chunk checkpoint: entries placed so far, unplaced offerings and the next offering to process.';
comment on column public.scheduling_runs.unplaced is
  'Offerings the engine could not place, with the blocking constraints. A draft with an unresolved entry here cannot be published (FR-GEN-002).';
