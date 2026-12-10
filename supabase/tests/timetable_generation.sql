-- Acadence · Phase 8 · Timetable generation tests
--
-- Runs after every migration on the disposable cluster and as `authenticated`
-- with a JWT subject, so RLS and the definer helpers decide every outcome.
--
-- Tenant: Delta (one faculty, department, session/semester, building, two
-- rooms, course, offering, lead lecturer and group) with an institution
-- administrator, a department administrator, a lecturer and a neighbouring
-- tenant.
--
-- Covers: run creation with an immutable input snapshot and seed, progress
-- checkpoints, completion writing a new draft (never a version), the unplaced
-- offering publication guard, cancellation, role and tenant boundaries, and
-- read-only direct access.

\set ON_ERROR_STOP on
set client_min_messages = warning;

-- ---------------------------------------------------------------------------
-- Seed
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('d0e00000-0000-4000-8000-0000000000a1', 'admin.delta@delta.test',      '{"full_name":"Dana Delta"}'),
  ('d0e00000-0000-4000-8000-0000000000a2', 'department.delta@delta.test', '{"full_name":"Dele Delta"}'),
  ('d0e00000-0000-4000-8000-0000000000a3', 'lecturer.delta@delta.test',   '{"full_name":"Lola Delta"}'),
  ('d0e00000-0000-4000-8000-0000000000a9', 'admin.omega@omega.test',      '{"full_name":"Omar Omega"}');

insert into public.institutions (id, name, slug, status) values
  ('d0e00000-0000-4000-8000-000000000001', 'Delta University', 'delta-university', 'active'),
  ('d0e00000-0000-4000-8000-000000000002', 'Omega College', 'omega-college', 'active');

-- Phase 9.5: setup is platform-owned by default; these tests exercise the
-- institution administrator path, so they opt into self-service first.
update public.institutions set self_service_setup = true;

insert into public.campuses (id, institution_id, name, code) values
  ('d0e00000-0000-4000-8000-0000000000b1', 'd0e00000-0000-4000-8000-000000000001', 'Main campus', 'DELTA-MAIN');

insert into public.faculties (id, institution_id, name, code) values
  ('d0e00000-0000-4000-8000-0000000000b2', 'd0e00000-0000-4000-8000-000000000001', 'Faculty of Science', 'SCI');

insert into public.departments (id, institution_id, faculty_id, name, code) values
  ('d0e00000-0000-4000-8000-0000000000b3', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000b2', 'Computer Science', 'CSC');

insert into public.academic_sessions (id, institution_id, name, starts_on, ends_on) values
  ('d0e00000-0000-4000-8000-0000000000b5', 'd0e00000-0000-4000-8000-000000000001',
   '2029/2030', '2029-09-01', '2030-07-31');

insert into public.semesters (
  id, institution_id, session_id, name, sequence,
  teaching_starts_on, teaching_ends_on, exam_starts_on, exam_ends_on
) values
  ('d0e00000-0000-4000-8000-0000000000b6', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000b5', 'First Semester', 1,
   '2029-09-10', '2029-12-14', '2030-01-07', '2030-01-25');

insert into public.buildings (id, institution_id, campus_id, name, code) values
  ('d0e00000-0000-4000-8000-0000000000c1', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000b1', 'Science Block', 'DSB');

insert into public.rooms (id, institution_id, building_id, name, code, room_type, capacity) values
  ('d0e00000-0000-4000-8000-0000000000c2', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000c1', 'Room D1', 'D1', 'classroom', 40),
  ('d0e00000-0000-4000-8000-0000000000c3', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000c1', 'Hall D2', 'D2', 'lecture_hall', 120);

insert into public.room_availability (
  institution_id, room_id, semester_id, day_of_week, opens_at, closes_at
) values
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000c2', 'd0e00000-0000-4000-8000-0000000000b6', 1, '08:00', '18:00'),
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000c2', 'd0e00000-0000-4000-8000-0000000000b6', 2, '08:00', '18:00'),
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000c2', 'd0e00000-0000-4000-8000-0000000000b6', 3, '08:00', '18:00'),
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000c2', 'd0e00000-0000-4000-8000-0000000000b6', 4, '08:00', '18:00'),
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000c2', 'd0e00000-0000-4000-8000-0000000000b6', 5, '08:00', '18:00');

insert into public.programmes (id, institution_id, department_id, code, name, level, duration_years) values
  ('d0e00000-0000-4000-8000-0000000000d3', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000b3', 'BSC-CS', 'BSc Computer Science', 'undergraduate', 4);

insert into public.courses (
  id, institution_id, department_id, code, title, units, level, required_room_type
) values
  ('d0e00000-0000-4000-8000-0000000000d1', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000b3', 'DSC101', 'Algorithms', 2, 100, 'classroom');

insert into public.lecturers (
  id, institution_id, user_id, staff_number, first_name, last_name, department_id
) values
  ('d0e00000-0000-4000-8000-0000000000e1', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000a3', 'D-100', 'Lola', 'Delta',
   'd0e00000-0000-4000-8000-0000000000b3');

insert into public.lecturer_availability (
  institution_id, lecturer_id, semester_id, day_of_week, opens_at, closes_at
) values
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000e1', 'd0e00000-0000-4000-8000-0000000000b6', 1, '08:00', '13:00'),
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000e1', 'd0e00000-0000-4000-8000-0000000000b6', 3, '08:00', '13:00'),
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000e1', 'd0e00000-0000-4000-8000-0000000000b6', 5, '08:00', '13:00');

insert into public.student_groups (
  id, institution_id, programme_id, session_id, level, name, code, expected_size
) values
  ('d0e00000-0000-4000-8000-0000000000f1', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000d3', 'd0e00000-0000-4000-8000-0000000000b5',
   100, 'CS 100 cohort', 'D-CS-100', 30);

insert into public.course_offerings (
  id, institution_id, course_id, session_id, semester_id, expected_size
) values
  ('d0e00000-0000-4000-8000-0000000000e2', 'd0e00000-0000-4000-8000-000000000001',
   'd0e00000-0000-4000-8000-0000000000d1', 'd0e00000-0000-4000-8000-0000000000b5',
   'd0e00000-0000-4000-8000-0000000000b6', 30);

insert into public.course_offering_lecturers (
  institution_id, offering_id, lecturer_id, role, contact_hours
) values
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000e2',
   'd0e00000-0000-4000-8000-0000000000e1', 'lead', 2);

insert into public.course_offering_groups (institution_id, offering_id, group_id) values
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000e2',
   'd0e00000-0000-4000-8000-0000000000f1');

insert into public.institution_memberships (
  institution_id, user_id, role, status, faculty_id, department_id, accepted_at
) values
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000a1',
   'institution_admin', 'active', null, null, now()),
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000a2',
   'department_admin', 'active', null, 'd0e00000-0000-4000-8000-0000000000b3', now()),
  ('d0e00000-0000-4000-8000-000000000001', 'd0e00000-0000-4000-8000-0000000000a3',
   'lecturer', 'active', null, null, now()),
  ('d0e00000-0000-4000-8000-000000000002', 'd0e00000-0000-4000-8000-0000000000a9',
   'institution_admin', 'active', null, null, now());

-- ---------------------------------------------------------------------------
-- Institution administrator: create, checkpoint, complete
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"d0e00000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);
set role authenticated;

select public.create_scheduling_run(
  'd0e00000-0000-4000-8000-0000000000b6',
  'd0e00000-0000-4000-8000-0000000000b3',
  null,
  42,
  'ts-test-1',
  '{"offerings":[{"id":"one"}],"seed":42}'::jsonb
) as run_id \gset

select test.assert(
  (select status from public.scheduling_runs where id = :'run_id'::uuid) = 'running',
  'a new run starts running'
);

select test.assert(
  (select seed from public.scheduling_runs where id = :'run_id'::uuid) = 42,
  'the seed is stored on the run'
);

select test.assert(
  (select input from public.scheduling_runs where id = :'run_id'::uuid) = '{"offerings":[{"id":"one"}],"seed":42}'::jsonb,
  'the input snapshot is stored verbatim'
);

select test.assert(
  (select department_id from public.scheduling_runs where id = :'run_id'::uuid)
    = 'd0e00000-0000-4000-8000-0000000000b3',
  'the run records its scope'
);

select test.expect_error(
  format('update public.scheduling_runs set progress = 50 where id = %L', :'run_id'),
  '42501',
  'authenticated users cannot write a run directly'
);

select test.expect_error(
  $sql$insert into public.scheduling_runs (institution_id, semester_id, seed, engine_version)
       values ('d0e00000-0000-4000-8000-000000000001',
               'd0e00000-0000-4000-8000-0000000000b6', 1, 'forged')$sql$,
  '42501',
  'a run cannot be inserted without the lifecycle function'
);

select test.assert(
  public.record_scheduling_progress(:'run_id'::uuid, 50, '{"cursor":1}'::jsonb),
  'a progress checkpoint is accepted while running'
);

select test.assert(
  (select progress from public.scheduling_runs where id = :'run_id'::uuid) = 50,
  'progress advances'
);

select public.complete_scheduling_run(
  :'run_id'::uuid,
  jsonb_build_object(
    'entries', jsonb_build_array(jsonb_build_object(
      'offering_id', 'd0e00000-0000-4000-8000-0000000000e2',
      'lecturer_id', 'd0e00000-0000-4000-8000-0000000000e1',
      'room_id', 'd0e00000-0000-4000-8000-0000000000c2',
      'group_id', 'd0e00000-0000-4000-8000-0000000000f1',
      'day_of_week', 1,
      'starts_at', '09:00',
      'ends_at', '11:00'
    )),
    'score', jsonb_build_object('total', 82.5)
  ),
  '[]'::jsonb,
  'Generated first semester'
) as draft_id \gset

select test.assert(
  (select status from public.scheduling_runs where id = :'run_id'::uuid) = 'completed',
  'completing the run marks it completed'
);

select test.assert(
  (select draft_id from public.scheduling_runs where id = :'run_id'::uuid) = :'draft_id'::uuid,
  'the completed run points at its draft'
);

select test.assert(
  (select count(*) from public.timetable_entries where draft_id = :'draft_id'::uuid) = 1,
  'the generated entries are written into the draft'
);

select test.assert(
  (select department_id from public.timetable_entries where draft_id = :'draft_id'::uuid)
    = 'd0e00000-0000-4000-8000-0000000000b3',
  'the entry department follows the offering'
);

select test.assert(
  (select count(*) from public.timetable_versions
    where semester_id = 'd0e00000-0000-4000-8000-0000000000b6') = 0,
  'generation never publishes a version'
);

select test.assert(
  (select jsonb_array_length(result -> 'entries') from public.scheduling_runs
    where id = :'run_id'::uuid) = 1,
  'the result snapshot keeps its entries'
);

select test.assert(
  (select jsonb_array_length(unplaced) from public.scheduling_runs
    where id = :'run_id'::uuid) = 0,
  'a fully placed run has no unplaced offerings'
);

select test.expect_error(
  format(
    'select public.complete_scheduling_run(%L, %L::jsonb, %L::jsonb, %L)',
    :'run_id', '{"entries":[]}', '[]', 'Again'
  ),
  'P0001',
  'a completed run cannot be completed twice'
);

-- ---------------------------------------------------------------------------
-- Unplaced offerings block publication until a slot exists
-- ---------------------------------------------------------------------------
select public.create_scheduling_run(
  'd0e00000-0000-4000-8000-0000000000b6',
  'd0e00000-0000-4000-8000-0000000000b3',
  null,
  7,
  'ts-test-1',
  '{"offerings":[]}'::jsonb
) as blocked_run \gset

select public.complete_scheduling_run(
  :'blocked_run'::uuid,
  '{"entries":[]}'::jsonb,
  jsonb_build_array(jsonb_build_object(
    'offering_id', 'd0e00000-0000-4000-8000-0000000000e2',
    'label', 'DSC101 · Algorithms',
    'reason', 'No room matches this offering''s capacity and suitability requirements.',
    'blocking', jsonb_build_array('A 500-seat room is required.')
  )),
  'Generated with an unplaced offering'
) as blocked_draft \gset

select test.assert(
  (select jsonb_array_length(unplaced) from public.scheduling_runs
    where id = :'blocked_run'::uuid) = 1,
  'the unplaced offering is stored on the run'
);

select test.expect_error(
  format('select public.publish_timetable_draft(%L, %L, %L::jsonb)', :'blocked_draft', 'Blocked', '{}'),
  'P0001',
  'a generated draft with an unplaced offering cannot be published'
);

insert into public.timetable_entries (
  institution_id, draft_id, offering_id, lecturer_id, room_id, group_id,
  day_of_week, starts_at, ends_at
) values (
  'd0e00000-0000-4000-8000-000000000001', :'blocked_draft'::uuid,
  'd0e00000-0000-4000-8000-0000000000e2',
  'd0e00000-0000-4000-8000-0000000000e1',
  'd0e00000-0000-4000-8000-0000000000c2',
  'd0e00000-0000-4000-8000-0000000000f1',
  2, '09:00', '11:00'
);

select public.publish_timetable_draft(:'blocked_draft', 'Completed by hand', '{}'::jsonb);

select test.assert(
  (select count(*) from public.timetable_versions
    where semester_id = 'd0e00000-0000-4000-8000-0000000000b6' and status = 'published') = 1,
  'adding a slot for the unplaced offering makes the draft publishable'
);

-- ---------------------------------------------------------------------------
-- Cancellation
-- ---------------------------------------------------------------------------
select public.create_scheduling_run(
  'd0e00000-0000-4000-8000-0000000000b6',
  'd0e00000-0000-4000-8000-0000000000b3',
  null,
  9,
  'ts-test-1',
  '{"offerings":[]}'::jsonb
) as cancelled_run \gset

select test.assert(
  public.cancel_scheduling_run(:'cancelled_run'::uuid) = 'cancelled',
  'cancelling a running job returns the cancelled status'
);

select test.assert(
  (select status from public.scheduling_runs where id = :'cancelled_run'::uuid) = 'cancelled',
  'the cancelled status is stored'
);

select test.assert(
  not public.record_scheduling_progress(:'cancelled_run'::uuid, 90, '{}'::jsonb),
  'a cancelled run no longer accepts checkpoints'
);

select test.expect_error(
  format(
    'select public.complete_scheduling_run(%L, %L::jsonb, %L::jsonb, %L)',
    :'cancelled_run', '{"entries":[]}', '[]', 'Too late'
  ),
  'P0001',
  'a cancelled run cannot write a draft'
);

-- ---------------------------------------------------------------------------
-- Immutability of the recorded input (as the cluster owner, past RLS)
-- ---------------------------------------------------------------------------
reset role;

select test.expect_error(
  format('update public.scheduling_runs set input = %L::jsonb where id = %L', '{"tampered":true}', :'run_id'),
  'P0001',
  'a run input snapshot cannot be rewritten'
);

select test.expect_error(
  format('update public.scheduling_runs set seed = 99 where id = %L', :'run_id'),
  'P0001',
  'a run seed cannot be changed'
);

set role authenticated;

-- ---------------------------------------------------------------------------
-- Role and tenant boundaries
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"d0e00000-0000-4000-8000-0000000000a3","role":"authenticated"}',
  false
);

select test.expect_error(
  $sql$select public.create_scheduling_run(
         'd0e00000-0000-4000-8000-0000000000b6',
         'd0e00000-0000-4000-8000-0000000000b3',
         null, 3, 'ts-test-1', '{}'::jsonb)$sql$,
  '42501',
  'a lecturer cannot start a generation run'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"d0e00000-0000-4000-8000-0000000000a9","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.scheduling_runs) = 0,
  'a neighbouring tenant sees no runs'
);

select test.expect_error(
  $sql$select public.create_scheduling_run(
         'd0e00000-0000-4000-8000-0000000000b6',
         'd0e00000-0000-4000-8000-0000000000b3',
         null, 4, 'ts-test-1', '{}'::jsonb)$sql$,
  '42501',
  'a neighbouring tenant cannot generate for this semester'
);

select set_config('request.jwt.claims', '{"role":"anon"}', false);
set role anon;

select test.expect_error(
  'select count(*) from public.scheduling_runs',
  '42501',
  'anonymous callers cannot read generation runs'
);

reset role;
