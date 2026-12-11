# Acadence — Screen Inventory

> **Document ID:** UX-SCR-001 · **Version:** 1.8 · **Status:** Phases 1–9.5 implemented; remainder planned · **Date:** 2026-12-10 · **Owner:** Design
> **Related:** [Design System](DESIGN_SYSTEM.md) · [PRD](../03-requirements/PRD.md) · [Roadmap](../10-implementation/IMPLEMENTATION_ROADMAP.md)

## 1. Route map

| Route | Screen | Roles | Phase | Status |
| --- | --- | --- | --- | --- |
| `/` | Public landing + sign-in entry | Public | 2 | **Implemented** |
| `(auth)/sign-in` | Sign in | Public | 2 | **Implemented** |
| `(auth)/sign-up` | Choose institution, lecturer or student | Public | 9.5 | **Implemented** |
| `(auth)/sign-up/institution` | Institution application (name, slug, type, admin credentials) | Public | 9.5 | **Implemented** |
| `(auth)/sign-up/lecturer` | Lecturer claim (institution, staff number, personal email) | Public | 9.5 | **Implemented** |
| `(auth)/sign-up/student` | Student claim (matric number, optional JAMB fallback, personal email) | Public | 9.5 | **Implemented** |
| `/onboarding` | Application status and reviewer note | Signed-in applicant | 9.5 | **Implemented** |
| `(auth)/forgot-password` | Password reset request | Public | 2 | **Implemented** |
| `(auth)/reset-password` | New password | Public (token) | 2 | **Implemented** |
| `(auth)/verify-email` | Email verification | Public (token) | 2 | Planned (hosted by Supabase confirmation) |
| `/invite/[token]` | Accept invitation / create invited account | Invited user | 3 | **Implemented** |
| `/platform` | Platform overview | Platform admin | 3 | **Implemented** |
| `/platform/institutions` | Institution list | Platform admin | 3 | **Implemented** |
| `/platform/institutions/new` | Provision institution | Super admin | 3 | **Implemented** |
| `/platform/institutions/[id]` | Institution detail (profile, admins, status, invitations, activity) | Platform admin | 3 | **Implemented** |
| `/platform/signups` | Institution applications and roster claims review | Super admin, platform staff | 9.5 | **Implemented** |
| `/platform/plans` | Plans and subscriptions | Platform admin | 16 | Planned |
| `/platform/audit` | Audit search | Platform admin, support | 18 | Planned |
| `/institution` | Institution overview | Institution admin | 3 | **Implemented** (sample metrics until Phase 15) |
| `/institution/settings` | Profile, branding, academic defaults | Institution admin | 3 | **Implemented** |
| `/institution/claims` | Approve or reject lecturer/student sign-up claims | Institution admin, platform staff | 9.5 | **Implemented** |
| `/institution/members` | Members, invitations, roles | Institution admin | 3 | **Implemented** |
| `/institution/academics` | Academic overview: counts, hierarchy, recent changes | Academic admin | 4 | **Implemented** |
| `/institution/academics/campuses` | Campuses (optional sites) | Academic admin | 4 | **Implemented** |
| `/institution/academics/faculties` | Faculties | Academic admin | 4 | **Implemented** |
| `/institution/academics/departments` | Departments | Academic admin | 4 | **Implemented** |
| `/institution/academics/sessions` | Academic sessions and semesters | Academic admin | 4 | **Implemented** |
| `/institution/academics/programmes` | Programmes | Academic admin | 4 | **Implemented** |
| `/institution/academics/courses` | Courses and programme curriculum | Academic admin | 4 | **Implemented** |
| `/institution/academics/offerings` | Course offerings, lecturer assignments, linked groups | Dept admin | 4b | **Implemented** |
| `/institution/academics/students` | Student roster, filters, CSV import | Academic admin | 4b | **Implemented** |
| `/institution/academics/lecturers` | Lecturer roster by department, CSV import | Academic admin | 4b | **Implemented** |
| `/institution/academics/groups` | Cohort groups and many-to-many membership | Dept admin | 4b | **Implemented** |
| `/institution/academics/calendar` | Calendar events and derived teaching weeks | Academic admin | 4b | **Implemented** |
| `/institution/facilities` | Facilities overview: counts, sections, conflict model | Facilities admin, dept admin | 5 | **Implemented** |
| `/institution/facilities/buildings` | Buildings per campus | Facilities admin | 5 | **Implemented** |
| `/institution/facilities/rooms` | Rooms, capacity, accessibility, room equipment | Facilities admin | 5 | **Implemented** |
| `/institution/facilities/features` | Institution feature/equipment catalogue | Facilities admin | 5 | **Implemented** |
| `/institution/facilities/availability` | Weekly availability windows per room per semester | Facilities admin | 5 | **Implemented** |
| `/institution/facilities/bookings` | Ad-hoc bookings and cancellation | Facilities admin, dept admin | 5 | **Implemented** |
| `/institution/facilities/utilisation` | Booked over available hours per room | Facilities admin | 5 | **Implemented** |
| `/institution/timetables` | Drafts per semester and published version summary | Dept/faculty admin | 6 | **Implemented** |
| `/institution/timetables/drafts/[id]` | Draft week grid (drag and drop), entry editor, conflict report, publish with warning acknowledgement, duplicate, CSV import | Dept/faculty admin | 6–7 | **Implemented** |
| `/institution/timetables/views` | Department, faculty, lecturer, group and room views with day/week filters | Scoped admin | 6 | **Implemented** |
| `/institution/timetables/versions` | Published version history and archive | Scoped admin | 6 | **Implemented** |
| `/institution/timetables/versions/[id]` | Immutable version snapshot and its stored conflict report | Scoped admin | 6–7 | **Implemented** |
| `/institution/timetables/availability` | Lecturer availability windows per semester | Dept/faculty admin | 7 | **Implemented** |
| `/institution/timetables/requests` | Change request review, conflict report and decisions | Dept/faculty admin | 6–7 | **Implemented** |
| `/institution/timetables/generate` | Start a generation run for a semester and scope; recent runs with status, progress and result | Dept/faculty admin | 8 | **Implemented** |
| `/institution/timetables/generate/[runId]` | Resumable progress, cancel, soft-score breakdown, unplaced offerings and blocking constraints, generated draft link | Dept/faculty admin | 8 | **Implemented** |
| `/faculty` | Faculty dashboard | Faculty admin | 15 | Planned |
| `/faculty/timetables` | Faculty timetables and approvals — served by `/institution/timetables` views | Faculty admin | 6 | Merged into `/institution/timetables` |
| `/department` | Department dashboard | Dept admin | 15 | Planned |
| `/department/timetables` | Draft grid, conflicts, publish — served by `/institution/timetables` | Dept admin | 6–7 | Merged into `/institution/timetables` |
| `/department/workloads` | Workload review — served by `/institution/workloads` | Dept admin | 9 | Merged into `/institution/workloads` |
| `/institution/workloads` | Department workload report, non-teaching hours, submission and approval | Dept/faculty/institution admin | 9 | **Implemented** |
| `/lecturer/workload` | Own workload figures, limit and approval status | Lecturer | 9 | **Implemented** |
| `/lecturer` | Lecturer dashboard | Lecturer | 15 | Planned |
| `/lecturer/timetable` | Personal timetable and change requests | Lecturer | 6 | **Implemented** |
| `/lecturer/requests` | Change requests — handled inline on the personal timetable | Lecturer | 6 | Merged into `/lecturer/timetable` |
| `/student` | Student dashboard | Student | 15 | Planned |
| `/student/timetable` | Personal published timetable | Student | 6 | **Implemented** |
| `/student/attendance` | Own attendance | Student | 12 | Planned |
| `/student/study` | AI study material and documents | Student | 13–14 | Planned |
| `/shared/calendar` | Read-only academic calendar, teaching weeks and personal feed link | All active members | 10 | **Implemented** |
| `/feeds/[token]` | Personal ICS feed (no session; token is the credential) | Calendar app | 10 | **Implemented** |
| `/shared/analytics` | Analytics and reports | Admin roles | 15 | Planned |
| `/shared/notifications` | Notification centre | All | 11 | Planned |

### Setup gate (Phase 9.5)

The academics and facilities screens render their lists for every permitted role, but the create, edit, archive and CSV import controls appear only when the caller may change them: platform staff always, and institution members only when `institutions.self_service_setup` is true. Otherwise the control is replaced with a notice that platform staff own the setup. The database enforces the same rule with the `guard_institution_setup` triggers.

Platform staff see `/platform` and `/platform/institutions` without the provision button or the status controls; those are super-admin only and the routes redirect them.

## 2. Shell elements (all authenticated screens)

Icon rail · grouped sidebar with capability filtering · top bar (breadcrumbs, search, theme, notifications, profile) · page header with context line and actions · content area using shared cards.

## 3. Screen acceptance checklist

Every screen must include:

1. A clear page title and role/institution context.
2. Loading, empty, error and success states.
3. Server-validated forms with field-level errors.
4. Permission-aware actions (hidden **and** server-enforced).
5. Keyboard navigation and accessible labels.
6. Responsive behaviour at 360 px, 768 px and 1440 px.
7. No fabricated data presented as live.

## 4. Revision history

| Version | Date | Author | Change |
| --- | --- | --- | --- |
| 1.0 | 2026-11-23 | Design | Initial inventory |
| 1.1 | 2026-11-25 | Design | Marked Phase 2 and Phase 3 routes implemented; campuses deferred |
| 1.2 | 2026-11-25 | Design | Added the Phase 4 academic screens; students, offerings, lecturers and calendar moved to Phase 4b |
| 1.3 | 2026-11-27 | Design | Marked the Phase 4b people, offering and calendar screens implemented |
| 1.4 | 2026-11-27 | Design | Replaced the single planned `/institution/rooms` row with the seven Phase 5 facilities screens |
| 1.5 | 2026-11-29 | Design | Timetable draft, version, availability and change-request screens marked implemented |
| 1.6 | 2026-11-29 | Design | Change-request review now shows the conflict report and warning acknowledgement |
| 1.7 | 2026-12-02 | Design | Added the generation start and run-monitor screens |
| 1.8 | 2026-12-10 | Design | Setup controls follow the self-service flag; provision and status controls are super-admin only |
