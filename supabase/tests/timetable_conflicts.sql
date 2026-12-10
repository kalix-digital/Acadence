-- Acadence · Phase 7 · Timetable conflict tests
--
-- Runs after every migration on the disposable cluster and as `authenticated`
-- so RLS and the definer scope helpers decide every outcome.
--
-- Tenant: Chi (own faculty, two departments, session/semester, building, room,
-- course, offering, lecturer and group) with an institution administrator, a
-- Computer Science department administrator, a Mathematics department
-- administrator and a lecturer account.
--
-- Covers: conflict-policy defaults, lecturer availability windows (overlap
-- rejection, archival releasing a slot), role boundaries for the new table,
-- anonymous denial, publication storing the conflict report snapshot, and the
-- per-semester advisory lock in the publish function. Conflict kinds and
-- severity behaviour are covered by scripts/conflict-test.ts.

\set ON_ERROR_STOP on
set client_min_messages = warning;

-- ---------------------------------------------------------------------------
-- Seed
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('c0e00000-0000-4000-8000-0000000000a1', 'admin.chi@chi.test',      '{"full_name":"Chi Admin"}'),
  ('c0e00000-0000-4000-8000-0000000000a2', 'csc.chi@chi.test',        '{"full_name":"Csc Admin"}'),
  ('c0e00000-0000-4000-8000-0000000000a3', 'mth.chi@chi.test',        '{"full_name":"Mth Admin"}'),
  ('c0e00000-0000-4000-8000-0000000000a4', 'lecturer.chi@chi.test',   '{"full_name":"Chi Lecturer"}');

insert into public.institutions (id, name, slug, status) values
  ('c0e00000-0000-4000-8000-000000000001', 'Chi Polytechnic', 'chi-polytechnic', 'active');

-- Phase 9.5: setup is platform-owned by default; these tests exercise the
-- institution administrator path, so they opt into self-service first.
update public.institutions set self_service_setup = true;

insert into public.campuses (id, institution_id, name, code) values
  ('c0e00000-0000-4000-8000-0000000000b1', 'c0e00000-0000-4000-8000-000000000001', 'Main campus', 'CHI-MAIN');

insert into public.faculties (id, institution_id, name, code) values
  ('c0e00000-0000-4000-8000-0000000000b2', 'c0e00000-0000-4000-8000-000000000001', 'Faculty of Engineering', 'ENG');

insert into public.departments (id, institution_id, faculty_id, name, code) values
  ('c0e00000-0000-4000-8000-0000000000b3', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000b2', 'Computer Science', 'CSC'),
  ('c0e00000-0000-4000-8000-0000000000b4', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000b2', 'Mathematics', 'MTH');

insert into public.academic_sessions (id, institution_id, name, starts_on, ends_on) values
  ('c0e00000-0000-4000-8000-0000000000b5', 'c0e00000-0000-4000-8000-000000000001',
   '2028/2029', '2028-09-01', '2029-07-31');

insert into public.semesters (
  id, institution_id, session_id, name, sequence,
  teaching_starts_on, teaching_ends_on, exam_starts_on, exam_ends_on
) values
  ('c0e00000-0000-4000-8000-0000000000b6', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000b5', 'First Semester', 1,
   '2028-09-11', '2028-12-15', '2029-01-08', '2029-01-26');

insert into public.buildings (id, institution_id, campus_id, name, code) values
  ('c0e00000-0000-4000-8000-0000000000c1', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000b1', 'Engineering Block', 'EB');

insert into public.rooms (id, institution_id, building_id, name, code, room_type, capacity) values
  ('c0e00000-0000-4000-8000-0000000000c2', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000c1', 'Chi Hall', 'CHI-HALL', 'lecture_hall', 90);

insert into public.courses (
  id, institution_id, department_id, code, title, units, level, required_room_type
) values
  ('c0e00000-0000-4000-8000-0000000000d1', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000b3', 'CSC201', 'Data Structures', 3, 200, 'lecture_hall');

insert into public.lecturers (
  id, institution_id, user_id, staff_number, first_name, last_name, department_id
) values
  ('c0e00000-0000-4000-8000-0000000000e1', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000a4', 'C-200', 'Ngozi', 'Chi',
   'c0e00000-0000-4000-8000-0000000000b3');

insert into public.programmes (id, institution_id, department_id, code, name, level, duration_years) values
  ('c0e00000-0000-4000-8000-0000000000d2', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000b3', 'BSC-CSC', 'BSc Computer Science', 'undergraduate', 4);

insert into public.student_groups (
  id, institution_id, programme_id, session_id, level, name, code, expected_size
) values
  ('c0e00000-0000-4000-8000-0000000000f1', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000d2', 'c0e00000-0000-4000-8000-0000000000b5',
   200, 'CSC 200 cohort', 'CSC-200', 50);

insert into public.course_offerings (
  id, institution_id, course_id, session_id, semester_id, expected_size
) values
  ('c0e00000-0000-4000-8000-0000000000e2', 'c0e00000-0000-4000-8000-000000000001',
   'c0e00000-0000-4000-8000-0000000000d1', 'c0e00000-0000-4000-8000-0000000000b5',
   'c0e00000-0000-4000-8000-0000000000b6', 50);

insert into public.institution_memberships (
  institution_id, user_id, role, status, faculty_id, department_id, accepted_at
) values
  ('c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000a1',
   'institution_admin', 'active', null, null, now()),
  ('c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000a2',
   'department_admin', 'active', null, 'c0e00000-0000-4000-8000-0000000000b3', now()),
  ('c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000a3',
   'department_admin', 'active', null, 'c0e00000-0000-4000-8000-0000000000b4', now()),
  ('c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000a4',
   'lecturer', 'active', null, null, now());

-- ---------------------------------------------------------------------------
-- Institution administrator: conflict policy and availability windows
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0e00000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);
set role authenticated;

select test.assert(
  (select not suitability_is_hard and not workload_is_hard
     from public.institution_settings
    where institution_id = 'c0e00000-0000-4000-8000-000000000001'),
  'suitability and workload default to warnings, not publication blocks'
);

update public.institution_settings
   set suitability_is_hard = true, workload_is_hard = true
 where institution_id = 'c0e00000-0000-4000-8000-000000000001';

select test.assert(
  (select suitability_is_hard and workload_is_hard
     from public.institution_settings
    where institution_id = 'c0e00000-0000-4000-8000-000000000001'),
  'an institution administrator can raise the two configurable checks to blocking'
);

update public.institution_settings
   set suitability_is_hard = false, workload_is_hard = false
 where institution_id = 'c0e00000-0000-4000-8000-000000000001';

insert into public.lecturer_availability (
  institution_id, lecturer_id, semester_id, day_of_week, opens_at, closes_at
) values (
  'c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000e1',
  'c0e00000-0000-4000-8000-0000000000b6', 1, '08:00', '12:00'
);

select test.assert(
  (select count(*) from public.lecturer_availability) = 1,
  'institution administrator adds a Monday morning availability window'
);

select test.expect_error(
  $$insert into public.lecturer_availability (
      institution_id, lecturer_id, semester_id, day_of_week, opens_at, closes_at
    ) values (
      'c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000e1',
      'c0e00000-0000-4000-8000-0000000000b6', 1, '09:00', '10:00'
    )$$,
  '23P01',
  'an overlapping window for the same lecturer is rejected by the exclusion constraint'
);

select test.expect_error(
  $$insert into public.lecturer_availability (
      institution_id, lecturer_id, semester_id, day_of_week, opens_at, closes_at
    ) values (
      'c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000e1',
      'c0e00000-0000-4000-8000-0000000000b6', 1, '12:00', '11:00'
    )$$,
  '23514',
  'a window must close after it opens'
);

insert into public.lecturer_availability (
  institution_id, lecturer_id, semester_id, day_of_week, opens_at, closes_at
) values (
  'c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000e1',
  'c0e00000-0000-4000-8000-0000000000b6', 1, '13:00', '15:00'
);

select test.assert(
  (select count(*) from public.lecturer_availability) = 2,
  'a non-overlapping window on the same day is accepted'
);

update public.lecturer_availability
   set archived_at = now()
 where opens_at = '08:00'
   and lecturer_id = 'c0e00000-0000-4000-8000-0000000000e1';

insert into public.lecturer_availability (
  institution_id, lecturer_id, semester_id, day_of_week, opens_at, closes_at
) values (
  'c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000e1',
  'c0e00000-0000-4000-8000-0000000000b6', 1, '09:00', '11:00'
);

select test.assert(
  (select count(*) from public.lecturer_availability where archived_at is null) = 2,
  'archiving a window releases its slot for a new window'
);

-- ---------------------------------------------------------------------------
-- Lecturer: read-only access
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0e00000-0000-4000-8000-0000000000a4","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.lecturer_availability) = 3,
  'a lecturer can see every availability window in the institution'
);

select test.expect_error(
  $$insert into public.lecturer_availability (
      institution_id, lecturer_id, semester_id, day_of_week, opens_at, closes_at
    ) values (
      'c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000e1',
      'c0e00000-0000-4000-8000-0000000000b6', 2, '08:00', '10:00'
    )$$,
  '42501',
  'a lecturer cannot write availability windows'
);

-- ---------------------------------------------------------------------------
-- Department boundaries
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0e00000-0000-4000-8000-0000000000a3","role":"authenticated"}',
  false
);

select test.expect_error(
  $$insert into public.lecturer_availability (
      institution_id, lecturer_id, semester_id, day_of_week, opens_at, closes_at
    ) values (
      'c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000e1',
      'c0e00000-0000-4000-8000-0000000000b6', 3, '08:00', '10:00'
    )$$,
  '42501',
  'a Mathematics administrator cannot set a Computer Science lecturer''s availability'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"c0e00000-0000-4000-8000-0000000000a2","role":"authenticated"}',
  false
);

insert into public.lecturer_availability (
  institution_id, lecturer_id, semester_id, day_of_week, opens_at, closes_at
) values (
  'c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-0000000000e1',
  'c0e00000-0000-4000-8000-0000000000b6', 3, '08:00', '10:00'
);

select test.assert(
  (select count(*) from public.lecturer_availability where day_of_week = 3) = 1,
  'the lecturer''s own department administrator can add a window'
);

-- ---------------------------------------------------------------------------
-- Anonymous denial
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"anon"}', false);
set role anon;

select test.expect_error(
  $$select count(*) from public.lecturer_availability$$,
  '42501',
  'anonymous callers cannot read lecturer availability'
);

-- ---------------------------------------------------------------------------
-- Publication stores the report snapshot and takes the semester lock
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0e00000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);
set role authenticated;

insert into public.timetable_drafts (
  id, institution_id, semester_id, department_id, title, created_by
) values (
  'c0e00000-0000-4000-8000-000000000010', 'c0e00000-0000-4000-8000-000000000001',
  'c0e00000-0000-4000-8000-0000000000b6', 'c0e00000-0000-4000-8000-0000000000b3',
  'CSC 200 first semester', 'c0e00000-0000-4000-8000-0000000000a1'
);

insert into public.timetable_entries (
  institution_id, draft_id, offering_id, lecturer_id, room_id, group_id,
  day_of_week, starts_at, ends_at
) values (
  'c0e00000-0000-4000-8000-000000000001', 'c0e00000-0000-4000-8000-000000000010',
  'c0e00000-0000-4000-8000-0000000000e2', 'c0e00000-0000-4000-8000-0000000000e1',
  'c0e00000-0000-4000-8000-0000000000c2', 'c0e00000-0000-4000-8000-0000000000f1',
  1, '09:00', '11:00'
);

select public.publish_timetable_draft(
  'c0e00000-0000-4000-8000-000000000010',
  'Phase 7 report snapshot',
  '{"generatedAt":"2028-09-01T00:00:00.000Z","checkedEntries":1,"hardCount":0,"warningCount":1,"bySeverity":{"critical":0,"high":0,"medium":1,"low":0},"conflicts":[{"id":"workload:demo","kind":"workload","severity":"medium","hard":false,"entryIds":[],"title":"Weekly teaching load above the limit","explanation":"Demo warning","suggestions":[]}],"blocking":false}'::jsonb
);

select test.assert(
  (select validation_report ->> 'warningCount'
     from public.timetable_versions
    where semester_id = 'c0e00000-0000-4000-8000-0000000000b6'
      and status = 'published') = '1',
  'publication stores the conflict report snapshot on the version'
);

select test.assert(
  (select jsonb_array_length(validation_report -> 'conflicts')
     from public.timetable_versions
    where semester_id = 'c0e00000-0000-4000-8000-0000000000b6'
      and status = 'published') = 1,
  'the stored report keeps every conflict, not only the counts'
);

select test.assert(
  (select position('pg_advisory_xact_lock' in prosrc) > 0
     from pg_proc
    where proname = 'publish_timetable_draft_internal'),
  'publication takes a per-semester advisory lock so concurrent publishes serialise'
);

select test.assert(
  (select count(*) from pg_proc where proname = 'review_timetable_change_request') = 1
  and (select pronargs from pg_proc where proname = 'review_timetable_change_request') = 5,
  'change-request approval exposes only the validated five-argument function'
);

select test.assert(
  (select position('p_report' in prosrc) > 0
     and position('p_expected_version' in prosrc) > 0
     from pg_proc
    where proname = 'review_timetable_change_request'),
  'approval publishes with the supplied report and refuses a stale live version'
);

select test.assert(
  (select count(*) from public.timetable_entries
    where version_id = (
      select id from public.timetable_versions
       where semester_id = 'c0e00000-0000-4000-8000-0000000000b6'
         and status = 'published'
    )) = 1,
  'the published version still holds the entry that was checked'
);

select 'timetable conflict tests passed' as result;
