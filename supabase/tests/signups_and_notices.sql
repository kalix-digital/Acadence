-- Acadence · Phase 9.5 · Sign-up, platform roles and lecture notices
--
-- Runs on the disposable cluster after every migration, as `authenticated`
-- with a JWT subject, so RLS and the definer commands decide every outcome.
--
-- Tenants: Sigma (complete enough to publish one entry) and Omega (neighbour).
-- Platform: one super admin and one platform staff member.
--
-- Covers: sign-up metadata → pending request, self-service visibility,
-- institution approval (super admin only), roster claims by matric and JAMB,
-- rejection, cross-tenant denial, the setup gate and its opt-in flag, platform
-- staff access to a tenant, and lecture notices (author, audience, date rules,
-- separation from the published version).

\set ON_ERROR_STOP on
set client_min_messages = warning;

-- ---------------------------------------------------------------------------
-- Seed (as the cluster owner, before switching to authenticated)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('c0de0000-0000-4000-8000-0000000000a1', 'super@plat95.test',      '{"full_name":"Sade Super"}'),
  ('c0de0000-0000-4000-8000-0000000000a2', 'staff@plat95.test',      '{"full_name":"Seyi Staff"}'),
  ('c0de0000-0000-4000-8000-0000000000a3', 'admin.sigma@s95.test',   '{"full_name":"Ada Sigma"}'),
  ('c0de0000-0000-4000-8000-0000000000a4', 'admin.omega@o95.test',   '{"full_name":"Omar Omega"}'),
  ('c0de0000-0000-4000-8000-0000000000a5', 'lead.sigma@s95.test',    '{"full_name":"Lara Sigma"}'),
  ('c0de0000-0000-4000-8000-0000000000a6', 'student.sigma@s95.test', '{"full_name":"Sam Sigma"}'),
  ('c0de0000-0000-4000-8000-0000000000a7', 'other.sigma@s95.test',   '{"full_name":"Titi Sigma"}'),
  ('c0de0000-0000-4000-8000-0000000000a8', 'founder@annex95.test',       '{"full_name":"Fola Annex"}'),
  ('c0de0000-0000-4000-8000-0000000000a9', 'claim.lecturer@s95.test','{"full_name":"Lekan Claim"}'),
  ('c0de0000-0000-4000-8000-0000000000aa', 'claim.student@s95.test', '{"full_name":"Bisi Claim"}'),
  ('c0de0000-0000-4000-8000-0000000000ab', 'claim.omega@o95.test',   '{"full_name":"Uche Omega"}'),
  ('c0de0000-0000-4000-8000-0000000000ae', 'assistant.sigma@s95.test','{"full_name":"Ade Assistant"}'),
  ('c0de0000-0000-4000-8000-0000000000ad', 'pending.sigma@s95.test',   '{"full_name":"Peni Pending"}');

insert into public.institutions (id, name, slug, status) values
  ('c0de0000-0000-4000-8000-000000000001', 'Sigma University', 'sig-95-university', 'active'),
  ('c0de0000-0000-4000-8000-000000000002', 'Omega College', 'omg-95-college', 'active');

insert into public.faculties (id, institution_id, name, code) values
  ('c0de0000-0000-4000-8000-0000000000b1', 'c0de0000-0000-4000-8000-000000000001',
   'Faculty of Science', 'SIG-SCI');

insert into public.departments (id, institution_id, faculty_id, name, code) values
  ('c0de0000-0000-4000-8000-0000000000b2', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b1', 'Computer Science', 'SIG-CSC');

insert into public.academic_sessions (id, institution_id, name, starts_on, ends_on) values
  ('c0de0000-0000-4000-8000-0000000000b3', 'c0de0000-0000-4000-8000-000000000001',
   '2029/2030', '2029-09-01', '2030-07-31');

insert into public.semesters (
  id, institution_id, session_id, name, sequence,
  teaching_starts_on, teaching_ends_on, exam_starts_on, exam_ends_on
) values
  ('c0de0000-0000-4000-8000-0000000000b4', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b3', 'First Semester', 1,
   '2029-09-10', '2029-12-14', '2030-01-07', '2030-01-25');

insert into public.programmes (
  id, institution_id, department_id, code, name, level, duration_years
) values
  ('c0de0000-0000-4000-8000-0000000000b5', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b2', 'CSC', 'BSc Computer Science', 'undergraduate', 4);

insert into public.courses (id, institution_id, department_id, code, title, units, level) values
  ('c0de0000-0000-4000-8000-0000000000b6', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b2', 'CSC101', 'Intro to Computing', 3, 100);

insert into public.student_groups (
  id, institution_id, programme_id, session_id, level, name, code
) values
  ('c0de0000-0000-4000-8000-0000000000b7', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b5', 'c0de0000-0000-4000-8000-0000000000b3',
   100, 'CSC 100 Group A', 'CSC-100A'),
  ('c0de0000-0000-4000-8000-0000000000b8', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b5', 'c0de0000-0000-4000-8000-0000000000b3',
   100, 'CSC 100 Group B', 'CSC-100B');

insert into public.lecturers (
  id, institution_id, user_id, staff_number, first_name, last_name, department_id
) values
  ('c0de0000-0000-4000-8000-0000000000c1', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000a5', 'SIG-001', 'Lara', 'Sigma',
   'c0de0000-0000-4000-8000-0000000000b2'),
  ('c0de0000-0000-4000-8000-0000000000c2', 'c0de0000-0000-4000-8000-000000000001',
   null, 'SIG-002', 'Lekan', 'Claim',
   'c0de0000-0000-4000-8000-0000000000b2'),
  ('c0de0000-0000-4000-8000-0000000000c3', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000ae', 'SIG-003', 'Ade', 'Assistant',
   'c0de0000-0000-4000-8000-0000000000b2');

insert into public.students (
  id, institution_id, user_id, matric_number, jamb_registration_number,
  first_name, last_name, programme_id, level
) values
  ('c0de0000-0000-4000-8000-0000000000d1', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000a6', 'SIG/2026/001', 'JAMB0000001AA',
   'Sam', 'Sigma', 'c0de0000-0000-4000-8000-0000000000b5', 100),
  ('c0de0000-0000-4000-8000-0000000000d2', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000a7', 'SIG/2026/002', null,
   'Titi', 'Sigma', 'c0de0000-0000-4000-8000-0000000000b5', 100),
  ('c0de0000-0000-4000-8000-0000000000d3', 'c0de0000-0000-4000-8000-000000000001',
   null, 'SIG/2026/003', 'JAMB00998877',
   'Bisi', 'Claim', 'c0de0000-0000-4000-8000-0000000000b5', 100);

insert into public.student_group_members (institution_id, group_id, student_id) values
  ('c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b7', 'c0de0000-0000-4000-8000-0000000000d1'),
  ('c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b8', 'c0de0000-0000-4000-8000-0000000000d2');

insert into public.institution_memberships (
  institution_id, user_id, role, status, accepted_at
) values
  (null, 'c0de0000-0000-4000-8000-0000000000a1', 'super_admin', 'active', now()),
  (null, 'c0de0000-0000-4000-8000-0000000000a2', 'platform_staff', 'active', now()),
  ('c0de0000-0000-4000-8000-000000000001', 'c0de0000-0000-4000-8000-0000000000a3',
   'institution_admin', 'active', now()),
  ('c0de0000-0000-4000-8000-000000000002', 'c0de0000-0000-4000-8000-0000000000a4',
   'institution_admin', 'active', now()),
  ('c0de0000-0000-4000-8000-000000000001', 'c0de0000-0000-4000-8000-0000000000a5',
   'lecturer', 'active', now()),
  ('c0de0000-0000-4000-8000-000000000001', 'c0de0000-0000-4000-8000-0000000000a6',
   'student', 'active', now()),
  ('c0de0000-0000-4000-8000-000000000001', 'c0de0000-0000-4000-8000-0000000000a7',
   'student', 'active', now()),
  ('c0de0000-0000-4000-8000-000000000001', 'c0de0000-0000-4000-8000-0000000000ae',
   'lecturer', 'active', now());

insert into public.course_offerings (
  id, institution_id, course_id, session_id, semester_id, coordinator_lecturer_id
) values
  ('c0de0000-0000-4000-8000-0000000000e1', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b6', 'c0de0000-0000-4000-8000-0000000000b3',
   'c0de0000-0000-4000-8000-0000000000b4', 'c0de0000-0000-4000-8000-0000000000c1');

insert into public.course_offering_lecturers (institution_id, offering_id, lecturer_id, role) values
  ('c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000e1', 'c0de0000-0000-4000-8000-0000000000c1', 'lead');

insert into public.timetable_versions (
  id, institution_id, semester_id, version_no, status, change_summary
) values
  ('c0de0000-0000-4000-8000-0000000000f1', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000b4', 1, 'published', 'Initial published timetable');

-- Monday, 2029-09-10, 09:00–10:00, for CSC 100 Group A.
insert into public.timetable_entries (
  id, institution_id, version_id, department_id, offering_id, lecturer_id,
  room_id, group_id, day_of_week, starts_at, ends_at
) values
  ('c0de0000-0000-4000-8000-0000000000f2', 'c0de0000-0000-4000-8000-000000000001',
   'c0de0000-0000-4000-8000-0000000000f1', 'c0de0000-0000-4000-8000-0000000000b2',
   'c0de0000-0000-4000-8000-0000000000e1', 'c0de0000-0000-4000-8000-0000000000c1',
   null, 'c0de0000-0000-4000-8000-0000000000b7', 1, '09:00', '10:00');

insert into public.signup_requests (
  id, user_id, email, kind, status, institution_id, identifier,
  alternate_identifier, full_name, institution_name, institution_slug, institution_type
) values
  ('c0de0000-0000-4000-8000-000000000101', 'c0de0000-0000-4000-8000-0000000000a8',
   'founder@annex95.test', 'institution', 'pending', null, null, null,
   'Fola Annex', 'Sigma Annex University', 'sigma-annex', 'university'),
  ('c0de0000-0000-4000-8000-000000000102', 'c0de0000-0000-4000-8000-0000000000a9',
   'claim.lecturer@s95.test', 'lecturer', 'pending',
   'c0de0000-0000-4000-8000-000000000001', 'SIG-002', null, 'Lekan Claim', null, null, null),
  ('c0de0000-0000-4000-8000-000000000103', 'c0de0000-0000-4000-8000-0000000000aa',
   'claim.student@s95.test', 'student', 'pending',
   'c0de0000-0000-4000-8000-000000000001', 'SIG/2025/999', 'JAMB00998877',
   'Bisi Claim', null, null, null),
  ('c0de0000-0000-4000-8000-000000000104', 'c0de0000-0000-4000-8000-0000000000ab',
   'claim.omega@o95.test', 'student', 'pending',
   'c0de0000-0000-4000-8000-000000000002', 'OMG/2026/001', null,
   'Uche Omega', null, null, null),
  ('c0de0000-0000-4000-8000-000000000105', 'c0de0000-0000-4000-8000-0000000000ad',
   'pending.sigma@s95.test', 'lecturer', 'pending',
   'c0de0000-0000-4000-8000-000000000001', 'SIG-003', null, 'Peni Pending', null, null, null);

-- ---------------------------------------------------------------------------
-- 1. Sign-up metadata becomes a pending request, never access
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values (
  'c0de0000-0000-4000-8000-0000000000ac',
  'new.student@s95.test',
  '{"full_name":"New Student","acadence_signup_kind":"student",
    "acadence_institution_id":"c0de0000-0000-4000-8000-000000000001",
    "acadence_identifier":"SIG/2026/009"}'
);

select test.assert(
  exists (
    select 1 from public.signup_requests
    where user_id = 'c0de0000-0000-4000-8000-0000000000ac'
      and kind = 'student'
      and status = 'pending'
      and identifier = 'SIG/2026/009'
  ),
  'sign-up metadata creates a pending student request'
);

select test.assert(
  not exists (
    select 1 from public.institution_memberships
    where user_id = 'c0de0000-0000-4000-8000-0000000000ac'
  ),
  'a sign-up request does not create a membership'
);

-- ---------------------------------------------------------------------------
-- 2. A claimant sees only their own applications
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000aa","role":"authenticated"}',
  false
);
set role authenticated;

select test.assert(
  (select count(*) from public.signup_requests) = 1,
  'a claimant reads exactly their own request'
);
select test.assert(
  (select kind from public.signup_requests limit 1) = 'student',
  'the visible request is the student claim'
);

-- ---------------------------------------------------------------------------
-- 3. Institution approval is super-admin only
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a2","role":"authenticated"}',
  false
);

select test.expect_error(
  'select public.approve_signup_request(''c0de0000-0000-4000-8000-000000000101'')',
  '42501',
  'platform staff cannot approve an institution'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);

select public.approve_signup_request('c0de0000-0000-4000-8000-000000000101');

select test.assert(
  exists (
    select 1 from public.institutions
    where name = 'Sigma Annex University'
      and slug = 'sigma-annex'
      and status = 'active'
  ),
  'approval creates an active institution'
);

select test.assert(
  exists (
    select 1
    from public.institution_memberships m
    join public.institutions i on i.id = m.institution_id
    where i.slug = 'sigma-annex'
      and m.user_id = 'c0de0000-0000-4000-8000-0000000000a8'
      and m.role = 'institution_admin'
      and m.status = 'active'
  ),
  'approval makes the applicant the institution admin'
);

select test.assert(
  (select status from public.signup_requests
    where id = 'c0de0000-0000-4000-8000-000000000101') = 'approved',
  'the approved request is marked approved'
);

-- ---------------------------------------------------------------------------
-- 4. Roster claims: staff number, then JAMB fallback
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a3","role":"authenticated"}',
  false
);

select public.approve_signup_request('c0de0000-0000-4000-8000-000000000102');

select test.assert(
  (select user_id from public.lecturers
    where staff_number = 'SIG-002') = 'c0de0000-0000-4000-8000-0000000000a9',
  'approving a lecturer claim links the roster record'
);
select test.assert(
  exists (
    select 1 from public.institution_memberships
    where user_id = 'c0de0000-0000-4000-8000-0000000000a9'
      and institution_id = 'c0de0000-0000-4000-8000-000000000001'
      and role = 'lecturer'
      and status = 'active'
  ),
  'approving a claim creates an active lecturer membership'
);

select public.approve_signup_request('c0de0000-0000-4000-8000-000000000103');

select test.assert(
  (select user_id from public.students where matric_number = 'SIG/2026/003')
    = 'c0de0000-0000-4000-8000-0000000000aa',
  'a claim falls back to the JAMB number when the matric number differs'
);
select test.assert(
  exists (
    select 1 from public.institution_memberships
    where user_id = 'c0de0000-0000-4000-8000-0000000000aa'
      and role = 'student'
      and status = 'active'
  ),
  'approving a student claim creates an active student membership'
);

-- ---------------------------------------------------------------------------
-- 5. Claims cannot be approved across tenants
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a4","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.signup_requests) = 1,
  'the Omega admin sees only the Omega claim'
);

select test.assert(
  (select count(*) from public.signup_requests) = 1,
  'the pending Sigma claim is invisible to the neighbouring admin'
);

select test.expect_error(
  'select public.reject_signup_request(''c0de0000-0000-4000-8000-000000000105'', ''no'')',
  '42501',
  'a neighbouring admin cannot reject another tenant''s claim'
);

-- ---------------------------------------------------------------------------
-- 6. Setup belongs to the platform unless self-service is enabled
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a3","role":"authenticated"}',
  false
);

select test.expect_error(
  $$insert into public.faculties (institution_id, name, code)
    values ('c0de0000-0000-4000-8000-000000000001', 'Faculty of Arts', 'SIG-ART')$$,
  '42501',
  'an institution admin cannot add structure while self-service is off'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a2","role":"authenticated"}',
  false
);

insert into public.faculties (institution_id, name, code)
values ('c0de0000-0000-4000-8000-000000000001', 'Faculty of Arts', 'SIG-ART');

select test.assert(
  exists (
    select 1 from public.faculties
    where institution_id = 'c0de0000-0000-4000-8000-000000000001'
      and code = 'SIG-ART'
  ),
  'platform staff can set up structure for any tenant'
);

select test.assert(
  (select count(*) from public.students
    where institution_id = 'c0de0000-0000-4000-8000-000000000001') = 3,
  'platform staff can read a tenant roster they are not a member of'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a1","role":"authenticated"}',
  false
);

update public.institutions
   set self_service_setup = true
 where id = 'c0de0000-0000-4000-8000-000000000001';

select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a3","role":"authenticated"}',
  false
);

insert into public.faculties (institution_id, name, code)
values ('c0de0000-0000-4000-8000-000000000001', 'Faculty of Law', 'SIG-LAW');

select test.assert(
  exists (
    select 1 from public.faculties
    where institution_id = 'c0de0000-0000-4000-8000-000000000001'
      and code = 'SIG-LAW'
  ),
  'the self-service flag lets the institution admin add structure'
);

select test.expect_error(
  $$update public.institutions
       set self_service_setup = false
     where id = 'c0de0000-0000-4000-8000-000000000001'$$,
  '42501',
  'a tenant admin cannot flip their own self-service flag'
);

select test.assert(
  (select count(*) from public.institutions
    where id = 'c0de0000-0000-4000-8000-000000000002') = 0,
  'a tenant admin cannot even read another tenant''s institution row'
);

-- ---------------------------------------------------------------------------
-- 7. Lecture notices
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a5","role":"authenticated"}',
  false
);

select public.post_lecture_notice(
  'c0de0000-0000-4000-8000-0000000000f2', '2029-09-10', 'cancelled', 'Lecturer is ill'
);

select test.assert(
  exists (
    select 1 from public.lecture_notices
    where entry_id = 'c0de0000-0000-4000-8000-0000000000f2'
      and occurrence_date = '2029-09-10'
      and status = 'cancelled'
  ),
  'the lead lecturer posts a cancellation for one occurrence'
);

select test.assert(
  not exists (
    select 1 from public.timetable_entries
    where id = 'c0de0000-0000-4000-8000-0000000000f2'
      and notes = 'Lecturer is ill'
  ),
  'a notice never mutates the published timetable entry'
);

select test.expect_error(
  $$select public.post_lecture_notice(
      'c0de0000-0000-4000-8000-0000000000f2', '2029-09-11', 'holds', null)$$,
  '22023',
  'a notice must fall on the entry''s weekday'
);

select test.expect_error(
  $$select public.post_lecture_notice(
      'c0de0000-0000-4000-8000-0000000000f2', '2030-02-04', 'holds', null)$$,
  '22023',
  'a notice must fall inside the semester teaching window'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000ae","role":"authenticated"}',
  false
);

select test.expect_error(
  $$select public.post_lecture_notice(
      'c0de0000-0000-4000-8000-0000000000f2', '2029-09-10', 'holds', null)$$,
  '42501',
  'a lecturer who does not teach the class cannot post a notice'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a6","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.lecture_notices) = 1,
  'a student in the class sees the notice'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a7","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.lecture_notices) = 0,
  'a student in another group does not see the notice'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a4","role":"authenticated"}',
  false
);

select test.assert(
  (select count(*) from public.lecture_notices) = 0,
  'a neighbouring tenant cannot see the notice'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"c0de0000-0000-4000-8000-0000000000a3","role":"authenticated"}',
  false
);

select public.post_lecture_notice(
  'c0de0000-0000-4000-8000-0000000000f2', '2029-09-10', 'cancelled', 'Room closed'
);

select test.assert(
  (select message from public.lecture_notices
    where entry_id = 'c0de0000-0000-4000-8000-0000000000f2'
      and occurrence_date = '2029-09-10') = 'Room closed',
  'posting the same date again replaces the notice'
);

-- ---------------------------------------------------------------------------
-- 8. Platform activity is recorded in the tenant's trail
-- ---------------------------------------------------------------------------
reset role;

select test.assert(
  exists (
    select 1 from public.institution_activity
    where institution_id = 'c0de0000-0000-4000-8000-000000000001'
      and action = 'notice.posted'
  ),
  'a lecture notice is written to the institution activity trail'
);

select test.assert(
  exists (
    select 1 from public.institution_activity
    where institution_id = 'c0de0000-0000-4000-8000-000000000001'
      and action = 'academic.faculty.created'
      and actor_id = 'c0de0000-0000-4000-8000-0000000000a2'
  ),
  'a platform staff action is attributed to them in the tenant trail'
);
