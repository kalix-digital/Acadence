-- Acadence · Phase 9 · Lecturer workload tests
--
-- Runs after every migration on the disposable cluster and as `authenticated`
-- with a JWT subject, so RLS and the definer helpers decide every outcome.
--
-- Tenant: Zeta (one faculty, department, semester and two lecturers) with an
-- institution administrator, a faculty administrator, a department
-- administrator, a linked lecturer and a neighbouring tenant.
--
-- Covers: limit resolution and precedence, limit scope, non-teaching hours,
-- submission completeness, the submitted/approved lock, rejection with a
-- reason, approval snapshots, role and tenant boundaries, read-only tables.

\set ON_ERROR_STOP on
set client_min_messages = warning;

-- ---------------------------------------------------------------------------
-- Seed
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('e0a00000-0000-4000-8000-0000000000a1', 'admin.zeta@zeta.test',      '{"full_name":"Zara Zeta"}'),
  ('e0a00000-0000-4000-8000-0000000000a2', 'department.zeta@zeta.test', '{"full_name":"Zed Zeta"}'),
  ('e0a00000-0000-4000-8000-0000000000a3', 'faculty.zeta@zeta.test',    '{"full_name":"Fola Zeta"}'),
  ('e0a00000-0000-4000-8000-0000000000a4', 'lecturer.zeta@zeta.test',   '{"full_name":"Lara Zeta"}'),
  ('e0a00000-0000-4000-8000-0000000000a5', 'other.zeta@zeta.test',      '{"full_name":"Bode Zeta"}'),
  ('e0a00000-0000-4000-8000-0000000000a9', 'admin.omega.neighbour@omega.test', '{"full_name":"Omar Omega"}');

insert into public.institutions (id, name, slug, status) values
  ('e0a00000-0000-4000-8000-000000000001', 'Zeta University', 'zeta-workload', 'active'),
  ('e0a00000-0000-4000-8000-000000000002', 'Omega College', 'omega-workload', 'active');

-- Phase 9.5: setup is platform-owned by default; these tests exercise the
-- institution administrator path, so they opt into self-service first.
update public.institutions set self_service_setup = true;

insert into public.faculties (id, institution_id, name, code) values
  ('e0a00000-0000-4000-8000-0000000000b2', 'e0a00000-0000-4000-8000-000000000001',
   'Faculty of Science', 'ZSCI');

insert into public.departments (id, institution_id, faculty_id, name, code) values
  ('e0a00000-0000-4000-8000-0000000000b3', 'e0a00000-0000-4000-8000-000000000001',
   'e0a00000-0000-4000-8000-0000000000b2', 'Computer Science', 'ZCSC');

insert into public.academic_sessions (id, institution_id, name, starts_on, ends_on) values
  ('e0a00000-0000-4000-8000-0000000000b5', 'e0a00000-0000-4000-8000-000000000001',
   '2029/2030', '2029-09-01', '2030-07-31');

insert into public.semesters (
  id, institution_id, session_id, name, sequence,
  teaching_starts_on, teaching_ends_on, exam_starts_on, exam_ends_on
) values
  ('e0a00000-0000-4000-8000-0000000000b6', 'e0a00000-0000-4000-8000-000000000001',
   'e0a00000-0000-4000-8000-0000000000b5', 'First Semester', 1,
   '2029-09-10', '2029-12-14', '2030-01-07', '2030-01-25');

insert into public.lecturers (
  id, institution_id, user_id, staff_number, first_name, last_name, department_id
) values
  ('e0a00000-0000-4000-8000-0000000000e1', 'e0a00000-0000-4000-8000-000000000001',
   'e0a00000-0000-4000-8000-0000000000a4', 'Z-100', 'Lara', 'Zeta',
   'e0a00000-0000-4000-8000-0000000000b3'),
  ('e0a00000-0000-4000-8000-0000000000e2', 'e0a00000-0000-4000-8000-000000000001',
   null, 'Z-101', 'Bode', 'Zeta',
   'e0a00000-0000-4000-8000-0000000000b3');

insert into public.institution_memberships (
  institution_id, user_id, role, status, faculty_id, department_id, accepted_at
) values
  ('e0a00000-0000-4000-8000-000000000001', 'e0a00000-0000-4000-8000-0000000000a1',
   'institution_admin', 'active', null, null, now()),
  ('e0a00000-0000-4000-8000-000000000001', 'e0a00000-0000-4000-8000-0000000000a2',
   'department_admin', 'active', null, 'e0a00000-0000-4000-8000-0000000000b3', now()),
  ('e0a00000-0000-4000-8000-000000000001', 'e0a00000-0000-4000-8000-0000000000a3',
   'faculty_admin', 'active', 'e0a00000-0000-4000-8000-0000000000b2', null, now()),
  ('e0a00000-0000-4000-8000-000000000001', 'e0a00000-0000-4000-8000-0000000000a4',
   'lecturer', 'active', null, null, now()),
  ('e0a00000-0000-4000-8000-000000000001', 'e0a00000-0000-4000-8000-0000000000a5',
   'lecturer', 'active', null, null, now()),
  ('e0a00000-0000-4000-8000-000000000002', 'e0a00000-0000-4000-8000-0000000000a9',
   'institution_admin', 'active', null, null, now());

-- ---------------------------------------------------------------------------
-- Limits: default, faculty, lecturer, and precedence (OQ-053)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"e0a00000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);
set role authenticated;

select test.assert(
  public.resolve_workload_limit(
    'e0a00000-0000-4000-8000-000000000001',
    'e0a00000-0000-4000-8000-0000000000e1'
  ) = 20,
  'the institution default applies when nothing overrides it'
);

select public.set_workload_limit(
  'e0a00000-0000-4000-8000-000000000001',
  'e0a00000-0000-4000-8000-0000000000b2',
  null,
  15
);

select test.assert(
  public.resolve_workload_limit(
    'e0a00000-0000-4000-8000-000000000001',
    'e0a00000-0000-4000-8000-0000000000e1'
  ) = 15,
  'a faculty override beats the institution default'
);

select public.set_workload_limit(
  'e0a00000-0000-4000-8000-000000000001',
  null,
  'e0a00000-0000-4000-8000-0000000000e1',
  8
);

select test.assert(
  public.resolve_workload_limit(
    'e0a00000-0000-4000-8000-000000000001',
    'e0a00000-0000-4000-8000-0000000000e1'
  ) = 8,
  'a lecturer override beats the faculty default'
);

select test.assert(
  public.resolve_workload_limit(
    'e0a00000-0000-4000-8000-000000000001',
    'e0a00000-0000-4000-8000-0000000000e2'
  ) = 15,
  'another lecturer keeps the faculty default'
);

select public.set_workload_limit(
  'e0a00000-0000-4000-8000-000000000001',
  null,
  'e0a00000-0000-4000-8000-0000000000e1',
  null
);

select test.assert(
  public.resolve_workload_limit(
    'e0a00000-0000-4000-8000-000000000001',
    'e0a00000-0000-4000-8000-0000000000e1'
  ) = 15,
  'removing a lecturer override falls back to the faculty default'
);

select test.expect_error(
  $sql$select public.set_workload_limit(
         'e0a00000-0000-4000-8000-000000000001', null, null, 12)$sql$,
  'P0001',
  'a limit must name a faculty or a lecturer'
);

select test.expect_error(
  $sql$select public.set_workload_limit(
         'e0a00000-0000-4000-8000-000000000001',
         'e0a00000-0000-4000-8000-0000000000b2', null, 0)$sql$,
  'P0001',
  'a limit must be greater than zero'
);

select test.expect_error(
  format(
    'insert into public.workload_limits (institution_id, lecturer_id, max_contact_hours) values (%L, %L, 10)',
    'e0a00000-0000-4000-8000-000000000001',
    'e0a00000-0000-4000-8000-0000000000e2'
  ),
  '42501',
  'limits cannot be written directly'
);

-- ---------------------------------------------------------------------------
-- Non-teaching hours and submission
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"e0a00000-0000-4000-8000-0000000000a2","role":"authenticated"}',
  false
);

select public.save_non_teaching_hours(
  'e0a00000-0000-4000-8000-0000000000b6',
  'e0a00000-0000-4000-8000-0000000000e1',
  6
);

select test.assert(
  (select non_teaching_hours from public.lecturer_workloads
    where semester_id = 'e0a00000-0000-4000-8000-0000000000b6'
      and lecturer_id = 'e0a00000-0000-4000-8000-0000000000e1') = 6,
  'a department admin saves non-teaching hours'
);

select test.assert(
  (select limit_hours from public.lecturer_workloads
    where semester_id = 'e0a00000-0000-4000-8000-0000000000b6'
      and lecturer_id = 'e0a00000-0000-4000-8000-0000000000e1') = 15,
  'the row records the resolved limit'
);

select test.expect_error(
  $sql$select public.save_non_teaching_hours(
         'e0a00000-0000-4000-8000-0000000000b6',
         'e0a00000-0000-4000-8000-0000000000e1', -1)$sql$,
  'P0001',
  'negative non-teaching hours are refused'
);

select test.expect_error(
  $sql$select public.submit_workload(
         'e0a00000-0000-4000-8000-0000000000b6',
         'e0a00000-0000-4000-8000-0000000000b3',
         jsonb_build_array(jsonb_build_object(
           'lecturer_id', 'e0a00000-0000-4000-8000-0000000000e1',
           'contact_hours', 12, 'non_teaching_hours', 6,
           'limit_hours', 15, 'teaching_weeks', 14)))$sql$,
  'P0001',
  'a submission must cover every active lecturer in the department'
);

select test.assert(
  public.submit_workload(
    'e0a00000-0000-4000-8000-0000000000b6',
    'e0a00000-0000-4000-8000-0000000000b3',
    jsonb_build_array(
      jsonb_build_object(
        'lecturer_id', 'e0a00000-0000-4000-8000-0000000000e1',
        'contact_hours', 12, 'non_teaching_hours', 6,
        'limit_hours', 15, 'teaching_weeks', 14),
      jsonb_build_object(
        'lecturer_id', 'e0a00000-0000-4000-8000-0000000000e2',
        'contact_hours', 9, 'non_teaching_hours', 3,
        'limit_hours', 15, 'teaching_weeks', 14)
    )
  ) = 'submitted',
  'a complete submission is accepted'
);

select test.assert(
  (select status from public.workload_submissions
    where semester_id = 'e0a00000-0000-4000-8000-0000000000b6'
      and department_id = 'e0a00000-0000-4000-8000-0000000000b3') = 'submitted',
  'the department record moves to submitted'
);

select test.expect_error(
  $sql$select public.save_non_teaching_hours(
         'e0a00000-0000-4000-8000-0000000000b6',
         'e0a00000-0000-4000-8000-0000000000e1', 9)$sql$,
  'P0001',
  'non-teaching hours are frozen while the record awaits approval'
);

select test.expect_error(
  $sql$select public.review_workload(
         'e0a00000-0000-4000-8000-0000000000b6',
         'e0a00000-0000-4000-8000-0000000000b3', true, null)$sql$,
  '42501',
  'a department admin cannot approve its own submission'
);

select test.expect_error(
  $sql$select public.set_workload_limit(
         'e0a00000-0000-4000-8000-000000000001',
         'e0a00000-0000-4000-8000-0000000000b2', null, 12)$sql$,
  '42501',
  'a department admin cannot change workload limits'
);

-- ---------------------------------------------------------------------------
-- Review: rejection with a reason, resubmission, approval snapshot
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"e0a00000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);

select test.expect_error(
  $sql$select public.review_workload(
         'e0a00000-0000-4000-8000-0000000000b6',
         'e0a00000-0000-4000-8000-0000000000b3', false, null)$sql$,
  'P0001',
  'sending a workload back requires a reason'
);

select test.assert(
  public.review_workload(
    'e0a00000-0000-4000-8000-0000000000b6',
    'e0a00000-0000-4000-8000-0000000000b3',
    false,
    'Bode Zeta teaches two courses; add the missing three hours.'
  ) = 'rejected',
  'a rejection is recorded'
);

select test.assert(
  (select review_note from public.workload_submissions
    where semester_id = 'e0a00000-0000-4000-8000-0000000000b6'
      and department_id = 'e0a00000-0000-4000-8000-0000000000b3')
    like 'Bode Zeta teaches%',
  'the rejection reason is stored'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"e0a00000-0000-4000-8000-0000000000a2","role":"authenticated"}',
  false
);

select public.save_non_teaching_hours(
  'e0a00000-0000-4000-8000-0000000000b6',
  'e0a00000-0000-4000-8000-0000000000e1',
  9
);

select test.assert(
  (select non_teaching_hours from public.lecturer_workloads
    where semester_id = 'e0a00000-0000-4000-8000-0000000000b6'
      and lecturer_id = 'e0a00000-0000-4000-8000-0000000000e1') = 9,
  'a rejected workload can be corrected'
);

select public.submit_workload(
  'e0a00000-0000-4000-8000-0000000000b6',
  'e0a00000-0000-4000-8000-0000000000b3',
  jsonb_build_array(
    jsonb_build_object(
      'lecturer_id', 'e0a00000-0000-4000-8000-0000000000e1',
      'contact_hours', 12, 'non_teaching_hours', 9,
      'limit_hours', 15, 'teaching_weeks', 14),
    jsonb_build_object(
      'lecturer_id', 'e0a00000-0000-4000-8000-0000000000e2',
      'contact_hours', 9, 'non_teaching_hours', 3,
      'limit_hours', 15, 'teaching_weeks', 14)
  )
);

select test.assert(
  (select status from public.workload_submissions
    where semester_id = 'e0a00000-0000-4000-8000-0000000000b6'
      and department_id = 'e0a00000-0000-4000-8000-0000000000b3') = 'submitted',
  'a corrected workload can be resubmitted'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"e0a00000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);

select test.assert(
  public.review_workload(
    'e0a00000-0000-4000-8000-0000000000b6',
    'e0a00000-0000-4000-8000-0000000000b3',
    true,
    'Approved for the first semester.'
  ) = 'approved',
  'the institution admin approves the submission'
);

select test.assert(
  (select jsonb_array_length(snapshot) from public.workload_submissions
    where semester_id = 'e0a00000-0000-4000-8000-0000000000b6'
      and department_id = 'e0a00000-0000-4000-8000-0000000000b3') = 2,
  'approval snapshots both lecturer rows'
);

select test.assert(
  (select snapshot -> 0 ->> 'contact_hours' from public.workload_submissions
    where semester_id = 'e0a00000-0000-4000-8000-0000000000b6'
      and department_id = 'e0a00000-0000-4000-8000-0000000000b3')::numeric >= 0,
  'the snapshot keeps the captured figures'
);

select test.expect_error(
  $sql$select public.submit_workload(
         'e0a00000-0000-4000-8000-0000000000b6',
         'e0a00000-0000-4000-8000-0000000000b3',
         jsonb_build_array(jsonb_build_object(
           'lecturer_id', 'e0a00000-0000-4000-8000-0000000000e1',
           'contact_hours', 12, 'non_teaching_hours', 9,
           'limit_hours', 15, 'teaching_weeks', 14)))$sql$,
  'P0001',
  'an approved workload cannot be submitted again'
);

-- ---------------------------------------------------------------------------
-- Lecturers read their own figures; scopes stay closed
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"e0a00000-0000-4000-8000-0000000000a4","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.lecturer_workloads) = 1,
  'a lecturer sees only their own workload row'
);

select test.assert(
  (select count(*) from public.workload_submissions) = 0,
  'a lecturer cannot read the department submission'
);

select test.expect_error(
  $sql$select public.submit_workload(
         'e0a00000-0000-4000-8000-0000000000b6',
         'e0a00000-0000-4000-8000-0000000000b3',
         '[]'::jsonb)$sql$,
  '42501',
  'a lecturer cannot submit a department workload'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"e0a00000-0000-4000-8000-0000000000a3","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.lecturer_workloads) = 2,
  'a faculty admin reads the department inside their faculty'
);

select test.assert(
  public.auth_can_manage_workload(
    'e0a00000-0000-4000-8000-000000000001',
    'e0a00000-0000-4000-8000-0000000000b3',
    null
  ),
  'a faculty admin manages workload for their faculty''s departments'
);

select test.expect_error(
  $sql$select public.review_workload(
         'e0a00000-0000-4000-8000-0000000000b6',
         'e0a00000-0000-4000-8000-0000000000b3', true, null)$sql$,
  '42501',
  'only an institution admin reviews workload'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"e0a00000-0000-4000-8000-0000000000a9","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.lecturer_workloads) = 0,
  'a neighbouring tenant sees no workload rows'
);

select test.assert(
  (select count(*) from public.workload_limits) = 0,
  'a neighbouring tenant sees no limits'
);

select test.expect_error(
  $sql$select public.submit_workload(
         'e0a00000-0000-4000-8000-0000000000b6',
         'e0a00000-0000-4000-8000-0000000000b3',
         '[]'::jsonb)$sql$,
  '42501',
  'a neighbouring tenant cannot submit for this department'
);

select set_config('request.jwt.claims', '{"role":"anon"}', false);
set role anon;

select test.expect_error(
  'select count(*) from public.lecturer_workloads',
  '42501',
  'anonymous callers cannot read workload rows'
);

select test.expect_error(
  'select count(*) from public.workload_submissions',
  '42501',
  'anonymous callers cannot read submissions'
);
