# Acadence — Technical Implementation Roadmap

> **Document ID:** IMP-001 · **Version:** 2.9 · **Status:** Active · **Date:** 2026-12-15 · **Owner:** Engineering Lead
> **Related:** [SRS](../03-requirements/SRS.md) · [Architecture](../04-architecture/SYSTEM_ARCHITECTURE.md) · [Testing](../09-testing/TESTING_STRATEGY.md) · [Screen Inventory](../07-ui-ux/SCREEN_INVENTORY.md)

## 1. Delivery rules

- Phases run in order. Business modules never start before their dependencies are complete.
- Each phase ends with a written completion report: implemented, partly implemented, mocked, pending, tests run, known gaps.
- **Approval gate:** after every phase, work stops until the phase is approved. No phase is declared complete because its interface exists.
- Documentation is updated in the same change set as the implementation.
- Every phase must pass the checks in the [testing strategy](../09-testing/TESTING_STRATEGY.md).

## 2. Phase status

| Phase | Module | Status | Exit criteria |
| --- | --- | --- | --- |
| 1 | Project foundation | **Complete** (tests pending) | App builds, shell renders, tokens shared, env documented |
| 2 | Authentication & authorisation | **Complete** (merged to `main`; hosted Supabase verification pending) | Sign-in/out/reset/verify work; RLS on all tables; role dashboards; isolation tests |
| 3 | Institution management | **Complete** (awaiting approval; hosted verification pending) | Provision → configure → onboard; suspension; membership scopes |
| 4 | Academic administration | **Complete** (awaiting approval) | Campuses, faculties, departments, sessions, semesters, programmes, courses, curricula |
| 4b | People, groups, offerings & calendar | **Complete** (merged to `main`; hosted verification pending) | Students, lecturers, cohort groups, course offerings, academic calendar, CSV imports |
| 5 | Classroom & facilities | **Complete** (merged to `main`; hosted verification pending) | Buildings, rooms, features, availability, bookings without overlap, utilisation |
| 6 | Timetable management | **Complete** (awaiting approval; hosted verification pending) | Drafts, grid editing, publish, immutable versions, personal views, change requests |
| 7 | Conflict detection | **Complete** (awaiting approval; hosted verification pending) | All conflict kinds, severity, explanations, publication block, concurrency safety |
| 8 | Timetable generation | **Complete** (awaiting approval; hosted verification pending) | Feasible drafts from constraints, unsatisfiable reporting, cancellable runs |
| 9 | Lecturer workload | **Complete** (awaiting approval; hosted verification pending) | Derived hours, limits, warnings, reports, approvals |
| 9.5 | Sign-up, platform roles & lecture notices | **Complete** (awaiting approval; hosted verification pending) | Institution/lecturer/student sign-up with review, matric/JAMB identity, super-admin/platform-staff tiers, exclusive setup with self-service opt-in, per-occurrence lecture notices |
| 10 | Academic calendar | **Complete** (awaiting approval; hosted verification pending) | Shared calendar, derived teaching weeks, personal ICS feeds, revocable links |
| 11 | Notifications | Not started | In-app + email, preferences, tenant-safe recipients |
| 12 | Attendance | Not started | Records, import, corrections, history, statistics |
| 13 | AI learning assistant | Not started | Grounded generations, credit ledger, review flow |
| 14 | Document generation | Not started | PDFs, storage metadata, signed downloads, approval |
| 15 | Analytics | Not started | Real metrics with "as of", role dashboards, exports |
| 16 | Subscriptions | Not started | Plans, periods, payments, server-side limit enforcement |
| 17 | White-label | Not started | Institution branding/domain configuration |
| 18 | Security hardening | Not started | Threat model verified, rate limits, audit coverage, dependency review |
| 19 | Performance | Not started | Index review, load results, generation benchmarks |
| 20 | Production deployment | Not started | Environments, backups, monitoring, runbooks |

## 3. Phase 1 report (delivered)

**Implemented**

- Next.js 16 App Router + TypeScript + Tailwind v4 + shadcn/ui (Radix) + Lucide + Recharts, ESLint configured.
- Design tokens for dark (default) and light themes, `dashboard-surface` and `glass-panel` treatments.
- Shell: icon rail, collapsible grouped sidebar with phase markers, sticky top bar (breadcrumbs, search, theme selector, notifications, account menu), mobile navigation sheet.
- Institution dashboard: welcome banner, stat cards, timetable activity chart, room utilisation donut, conflicts, events, workload, recent activity table.
- Supabase browser/server client factories with lazy environment validation, `.env.example`, project README, this documentation set.

**Not yet implemented**

- Automated test infrastructure (Vitest/Playwright) and CI pipelines.
- Authentication, database schema/migrations, RLS policies, middleware route protection.
- Logging/monitoring wiring and formatting (Prettier) configuration.
- All business modules from Phase 2 onward.

**Verification performed**

- `npm run lint` — pass.
- `npm run build` — pass (TypeScript clean, `/` prerendered).
- Dev server on `0.0.0.0:3000` answered `HTTP 200` for `/` with the preview host header and returned the dashboard markup.

## 4. Phase 2 report (delivered)

**Implemented**

- Tenancy migrations: `institutions`, `institution_settings`, `profiles`, `institution_memberships`, enums, profile-on-signup trigger, tenant helper functions.
- RLS enabled on all four tables with an institution-admin/platform-admin policy matrix; `anon` has no access; institution admins cannot grant platform roles or delete themselves.
- Invitation acceptance through the `accept_invitation(uuid)` definer RPC, so no membership policy reads its own table.
- Next.js 16 `proxy.ts` session refresh (replacing the deprecated `middleware` convention) and route protection for `/institution`, `/platform`, `/lecturer`, `/student`, `/no-access`.
- Email/password sign-in, password reset (PKCE callback plus token-hash confirmation), sign-out, and safe `next` redirects.
- Membership and capability resolution (`getAuthContext`, `requireUser`, `requireMember`, `requireCapability`) with a role → capability map.
- Public landing page, auth route group, membership-less `/no-access` guidance, and a capability-filtered shell that renders the resolved user, institution and role instead of placeholder identity.
- Typed subset of the schema in `src/types/database.ts`; `cacheComponents` disabled because authenticated routes read the session per request.

**Not yet implemented**

- Invitation creation/acceptance and member management screens (Phase 3), and the `/platform`, `/lecturer`, `/student` landing pages (guards exist, pages do not).
- Vitest/Playwright application tests, CI and a hosted deployment.
- Verification against a hosted Supabase project: the migrations were proven on a disposable PostgreSQL 16 cluster, not on a hosted project.

**Verification performed**

- `npm run lint` — pass.
- `npm run build` — pass; `/institution` and `/no-access` are dynamic, `/` and the auth screens are static.
- `next start` with a preview `Host` header: `/`, `/sign-in`, `/forgot-password` returned `200`; `/institution` and `/no-access` returned `307` to `/sign-in?next=…` while unauthenticated; `/auth/callback` without a code redirected to the sign-in error state.
- `npm run db:test` against a disposable PostgreSQL 16.15 cluster: both migrations apply with `ON_ERROR_STOP=1`; all tenant-isolation assertions pass for two institutions. Reinstating the previous membership update policy reproduces `infinite recursion detected in policy`.

**Follow-up fix (same phase)**

- The original `memberships_update` policy read `institution_memberships` inside its own `WITH CHECK`, which made every membership update recurse. Update rights are now limited to admins, and invitation acceptance uses the `accept_invitation` definer RPC.

## 5. Phase 3 report (delivered)

**Decisions applied before implementation**

| Open question | Decision |
| --- | --- |
| OQ-003 | Invitation-only accounts. No public self-registration; the invited address creates an account only by accepting a single-use token. |
| OQ-004 | `/institution` stays path-based, with an institution switcher for users who belong to several tenants. Subdomains deferred to Phase 17. |
| OQ-005 | No impersonation in v1. Support visibility is read-only and tenant-scoped. |
| Provisioning | Platform administrators provision institutions; there is no public request form. |
| Scope | Institutions, settings, branding, memberships, invitations and activity. Campuses remain with the academic hierarchy in Phase 4–5. |

**Implemented**

- Migration `20261124120000_institution_management.sql`: `institution_invitations` (hashed single-use tokens, expiry, revocation), `institution_activity` (append-only audit trail written by definer triggers), `profiles.email`, a column-level guard that only platform administrators may change institution status or slug, and three definer RPCs: `create_invitation`, `invitation_preview`, `accept_invitation_token`.
- Invitation authorisation is enforced in the database: platform admin, or institution admin of that institution only; platform roles cannot be invited; duplicate pending invitations and existing members are rejected; the invited address must match the accepting account.
- Platform console: overview with real counts, institution list, provisioning form, institution detail with status controls, administrator invitation and activity trail.
- Institution settings: profile, branding, timezone, working days, slot length, teaching day, weekly contact-hour limit and exam-teaching policy, validated server-side.
- Members and roles: member list with real profile emails, role changes, suspension/reactivation, removal, invitation creation with a copyable one-time link, and invitation revocation. Administrators cannot change their own role, status or membership.
- Public `/invite/[token]` acceptance screen: previews the institution and role, supports an existing account or creates one for the invited address, enforces email match, and reports accepted/revoked/expired/consumed states.
- Invitation email through Resend when `RESEND_API_KEY` is set; otherwise the link is returned to the inviter. Tokens are stored only as SHA-256 hashes and are never logged.
- Institution switcher backed by an http-only cookie that is re-validated against active memberships on every request; navigation and shell render platform or institution trees.
- Profile emails are backfilled and maintained by the signup trigger, so members lists never invent identity data.

**Not yet implemented**

- Campuses, faculties and departments (Phase 4–5), and the institution onboarding checklist (FR-INST-008).
- Platform analytics beyond counts, and support tooling (no impersonation by decision).
- Hosted verification: the migrations are proven on a disposable PostgreSQL 16 cluster, not a hosted Supabase project; Resend delivery has not been exercised with a live API key.
- Vitest/Playwright application tests and CI wiring.

**Verification performed**

- `npm run db:test` — both Phase 2 migrations plus the Phase 3 migration apply with `ON_ERROR_STOP=1`; `tenancy_isolation.sql` and `institution_management.sql` both pass. The Phase 3 suite covers authorisation of invitation creation (including cross-tenant and lecturer denial), token acceptance by the wrong email, token reuse, revocation and re-invitation, status-guard rejection for institution admins, role escalation, activity-trail visibility per tenant, and `anon` denial.
- The first version of `create_invitation` failed the cross-tenant test: `auth_role()` is `NULL` for a non-member and `not (false or null)` is `NULL`, so the guard never fired. The guard now coalesces to `false`; the test that caught it is committed.
- `npm run lint` — pass.
- `npm run build` — pass; `/platform`, `/platform/institutions`, `/platform/institutions/new`, `/platform/institutions/[id]`, `/institution/members`, `/institution/settings` and `/invite/[token]` are dynamic.

## 5.1 Phase 4 report (delivered)

| Field | Value |
| --- | --- |
| Scope | Campuses, faculties, departments, academic sessions, semesters, programmes, courses and programme curricula. |
| Deferred by decision | Students, lecturers, student groups, course offerings, the academic calendar and CSV imports were separated from this phase so the hierarchy stabilises before people and scheduling records depend on it. |
| Migration | `20261125120000_academic_structure.sql` |
| Tests | `supabase/tests/academic_structure.sql` |

**Implemented**

- Hierarchy `campuses → faculties → departments`. `campus_id` is optional on a faculty (OQ-016), and every parent reference is a composite `(institution_id, id)` foreign key, so a record can never point at another tenant's parent — not even for `service_role`.
- Academic sessions and semesters with date-ordering constraints, and `programme_courses` linking programmes to shared courses (OQ-017) with a level and required/elective flag.
- Writes are role-scoped by `public.can_manage_academic_unit(institution_id, faculty_id, department_id)`: institution admins write anywhere in the institution, faculty admins inside their faculty, department admins inside their department. Reads are open to every active member of the tenant.
- Archive-only removal (OQ-018): `archived_at` on every table, no DELETE policy and no DELETE grant for `authenticated`.
- Every create, update, archive and restore is written to `institution_activity` by one definer trigger as `academic.<entity>.<action>`.
- Application: `/institution/academics` overview (counts, hierarchy, section links, recent academic changes) plus screens for campuses, faculties, departments, sessions and semesters, programmes, and courses and curriculum. Each has a validated create/edit form, search, active/archived filter, pagination and archive/restore.
- Navigation and the icon rail link to the academic screens instead of a Phase 4 placeholder.
- Validation is repeated server-side: codes, name lengths, unit and level ranges, date ordering, duplicate-code and RLS refusals are mapped to field-level messages.

**Not yet implemented**

- Students, lecturers, student groups, course offerings, the academic calendar and CSV/Excel imports (Phase 4b).
- Institution onboarding checklist (FR-INST-008).
- A single view of the whole academic tree; the hierarchy is browsed level by level.
- Requesting a wider scope from the UI: a faculty or department administrator can read the tenant but is refused writes outside their scope by the database.

**Verification performed**

- `npm run db:test` — four migrations apply with `ON_ERROR_STOP=1`; `tenancy_isolation.sql`, `institution_management.sql` and `academic_structure.sql` pass. Phase 4 coverage: institution/faculty/department administrator scope, cross-tenant insert refusal, cross-tenant UPDATE filtered to zero rows, composite-FK rejection of a foreign campus, duplicate codes, session/semester date rules, one course required by two programmes, archive and restore with activity records, missing DELETE privilege, platform cross-tenant visibility, and `anon` denial.
- Two defects were caught by the suite while writing it: SQL helpers that read `departments`/`programmes` were defined before those tables existed (moved below the DDL), and the activity trigger read `new.title` on tables without that column (replaced with `to_jsonb` access).
- `npm run lint` — pass, no warnings.
- `npm run build` — pass; `/institution/academics` and its six sub-routes are dynamic.

## 5.2 Phase 4b report (delivered)

| Field | Value |
| --- | --- |
| Scope | Students, lecturers, student groups and membership, course offerings with lecturer assignments and linked groups, the academic calendar, and CSV imports. |
| Migration | `20261126120000_people_offerings_calendar.sql` |
| Tests | `supabase/tests/people_offerings_calendar.sql` |

**Implemented**

- **Records before accounts (OQ-020).** `students` and `lecturers` carry a nullable `user_id` that is unique per institution. A roster can be imported or entered before anyone is invited, and an account is linked later without changing the record's identity.
- **Identifiers (OQ-021).** Matriculation and staff numbers are mandatory and unique across the institution; email is optional but unique case-insensitively when present. Both are checked in the database and reported per row during an import.
- **Cohort groups (OQ-022).** `student_groups` is programme + level + session; `student_group_members` is many-to-many with a partial unique index, so a student can be in a cohort group and a lab group at once, and a membership can be archived and restored.
- **Course offerings (OQ-023).** One offering per course per semester, with an optional coordinator, separate lecturer assignments (`lead`/`assistant`, optional contact hours) and linked student groups. A composite foreign key on `(institution_id, semester_id, session_id)` makes it impossible to place an offering in a semester from another session.
- **Calendar (OQ-024).** Events belong to a session and may be narrowed to a semester. Teaching weeks are derived in `src/lib/academics/calendar.ts` from the semester's teaching window and holiday events; nothing is stored, so editing a holiday immediately changes the count.
- **Imports (OQ-025).** `src/lib/academics/import.ts` reads RFC 4180 CSV (quoted fields, CRLF, BOM), accepts common header aliases, and validates every row against the same rules as the form plus existing identifiers and in-file duplicates. The panel validates first, then imports the whole batch in a single insert: one bad row imports nothing.
- **Screens.** `/institution/academics/students`, `/lecturers`, `/groups`, `/offerings` and `/calendar`, each with create/edit, search, filters, pagination, archive/restore and an import panel where it applies. The overview counts and navigation now include all five.
- **Database conventions.** The same composite tenant keys, definer scope helpers, archive-only removal and `institution_activity` logging as Phase 4. New resolvers: `student_group_programme`, `course_department`, `offering_course`.

**Not yet implemented**

- Excel (`.xlsx`) import; only CSV is read.
- Partial import or per-row retry; a file must be clean before anything is written.
- Linking an imported record to an account from the screen; the column exists and the invitation flow already accepts the role.
- Lecturer workload limits (Phase 9) and the ICS calendar feed (Phase 10).
- A search-based student picker for very large rosters; the group-membership form lists up to 500 students by surname.

**Verification performed**

- `npm run db:test` — five migrations apply with `ON_ERROR_STOP=1`; all four suites pass. Phase 4b coverage: records created without an account, one account per student, duplicate matric/staff/email rejection, malformed identifiers, department and faculty write scope, lecturer read-only access, many-to-many membership with duplicate rejection, cross-tenant membership and offering references, one offering per course per semester, semester/session mismatch, duplicate and unknown lecturer assignments, calendar date and session rules, archive/restore activity records, missing DELETE privilege, cross-tenant invisibility, and `anon` denial.
- `npm run lint` — pass, no warnings.
- `npm run build` — pass; the five new routes are dynamic and appear in the route table.
- Not verified: no hosted Supabase project is attached, so no screen has been exercised signed in; CSV import has been unit-checked only through its validation paths, not against a live database.

## 5.3 Phase 5 report (delivered)

**Decisions applied before implementation**

| Open question | Decision |
| --- | --- |
| OQ-014 | Bookings are auto-approved within scope. There is no approval queue; cancelling frees the slot. |
| OQ-026 | One `rooms` table for every room type, with a `room_type` enum identical to `courses.required_room_type`. |
| OQ-027 | `buildings.campus_id` is NOT NULL; the first building creates a "Main campus" when the institution has none. |
| OQ-028 | Institution-managed feature catalogue plus `room_feature_links` with an optional quantity. |
| OQ-029 | Availability is weekly windows per room per semester and is binding: a booking outside a window is refused. |
| OQ-030 | One dated row per booking, recurrence expanded by the caller, capacity enforced. |
| OQ-031 | Utilisation is booked hours over availability windows × teaching weeks. Booked hours are clipped to those same teaching days and windows, and a booking outside them is reported as excluded rather than counted. |

**Implemented**

- Migration `20261127120000_facilities.sql`: `buildings`, `rooms`, `room_features`, `room_feature_links`, `room_availability`, `room_bookings`; enums `room_type` and `booking_status`; `create extension if not exists btree_gist`.
- **Overlap (FR-ROOM-004).** A partial exclusion constraint over `(room_id, tsrange(starts_at, ends_at, '[)'))` where `status = 'confirmed'` rejects double bookings in the database, including concurrent inserts, and a cancelled booking releases its interval.
- **Capacity, availability and semester (FR-ROOM-002/003/007).** `validate_room_booking` runs before the row is written and refuses an archived room, an attendee count above capacity, a time outside a defined availability window, a booking outside the semester, or one that crosses midnight.
- **Room retirement.** Archiving a room with upcoming confirmed bookings is refused, and capacity cannot be reduced below an existing booking; both errors name the reason.
- **Availability collisions.** Two windows of the same room on the same weekday may not overlap, so "is this room open then?" has one answer.
- **Screens.** `/institution/facilities` plus `buildings`, `rooms` (with room equipment), `features`, `availability`, `bookings` and `utilisation`. The overview and navigation count real records; nothing is mocked.
- **Utilisation (FR-ROOM-006).** `src/lib/facilities/utilisation.ts` reuses `teachingWeeks` from Phase 4b, so holiday weeks leave the denominator, and the report is computed per room with building and campus context. The numerator is clipped to the same teaching days and availability windows, so a booking in a holiday, an exam week or a gap outside a window is counted as excluded (`excludedBookingCount`, shown on the screen) instead of pushing a room above 100%. The ratio is computed from minutes and capped at 1.
- **Permissions.** Institution and faculty administrators manage facilities through `auth_can_manage_facilities`; department administrators may create and cancel bookings for their own department only. Every new table is archive-only with an append-only activity trail.

**Not yet implemented**

- Approval workflows for bookings (decided against in OQ-014; the schema would only need a status value).
- Conflict checking against published timetable entries (FR-ROOM-005): timetables arrive in Phase 6, so the ad-hoc booking currently checks other ad-hoc bookings only.
- Recurring booking rules; a series is stored as one row per date, which is a deliberate trade-off for simple overlap checks and per-occurrence cancellation.
- Room suitability rules (a laboratory course needing a laboratory) and expected class size against capacity at scheduling time — Phase 7 builds them on `rooms.room_type`, `room_feature_links` and `course_offerings.expected_size`.

**Verification performed**

- `npm run db:test` — six migrations apply with `ON_ERROR_STOP=1`; all five suites pass. Phase 5 coverage: buildings and rooms created by an administrator; duplicate code and zero capacity rejected; a department administrator and a lecturer refused room writes; an overlapping availability window rejected while a back-to-back one is accepted; a valid booking confirmed; overlap rejected with `23P01`; adjacencies accepted; over-capacity, out-of-window, out-of-semester and midnight-crossing bookings rejected; cancellation freeing a slot; department scoping on insert and cancel; neighbouring-tenant invisibility; archive and shrink guards; no DELETE for `authenticated`; activity logging including `facilities.booking.cancelled`.
- `npm run lint` — pass, no warnings.
- `npm run build` — pass; the seven facilities routes are dynamic and appear in the route table.
- Utilisation mismatch fixed after review: bookings during holiday or exam weeks used to join the numerator while the denominator excluded those weeks, which could report more than 100%. Booked minutes are now intersected with the teaching-day windows that form the denominator. A scripted check of the pure function (a 10-hour Monday window, a two-week teaching window whose second week is a holiday, one 2-hour booking in each week) reports 10 available hours, 2 booked hours, 20% utilisation and one excluded booking; the previous numerator counted both bookings for 40%.
- Not verified: no hosted Supabase project is attached, so no screen has been exercised signed in, and the `btree_gist` extension has only been created on the disposable cluster.

## 5.4 Phase 6 report (delivered)

| Field | Value |
| --- | --- |
| Scope | Timetable drafts, week grid editing, entry assignment, import, publication, immutable versions, department/faculty/lecturer/group/room views, change requests. |
| Migration | `20261128120000_timetables.sql` |
| Tests | `supabase/tests/timetables.sql` |

**Decisions applied before implementation**

| Open question | Decision |
| --- | --- |
| OQ-007 | Teaching timetables only. Exam periods refuse teaching entries unless the institution allows teaching in exams. |
| OQ-032 | A weekly pattern per version: weekday plus start/end time. Holiday and exam weeks stay derived from the calendar. |
| OQ-033 | One live version per semester. A scoped draft publishes into it, carrying the previous version's entries outside that scope. |
| OQ-034 | Publication refuses the hard rules listed below; Phase 7 extends the same service with severity, explanations and soft warnings. |
| OQ-035 | Drag-and-drop grid with a form that can perform every move, so the editor works without a pointer. |
| OQ-036 | Lecturer requests, administrator approval, and approval republishes a new version in one transaction. |
| OQ-037 | CSV dry run then all-or-nothing import; draft duplication matches by code and reports skipped rows. |

**Implemented**

- Migration `20261128120000_timetables.sql`: `timetable_drafts`, `timetable_versions`, `timetable_entries`, `timetable_change_requests`; enums `timetable_status` and `change_request_status`; the `timerange` type over `time`.
- **Drafts and scopes (FR-TT-001).** A draft belongs to one semester and to a department, a faculty or the whole institution. Entry writes are refused when the offering sits in another semester or outside the draft's scope; the department is derived from the offering.
- **Grid entries (FR-TT-002/003).** Add, edit, move and remove draft entries with offering, lecturer, room, student group, weekday and times, plus fixed entries that have no offering. Six exclusion constraints reject a double-booked room, lecturer or group inside a draft and again inside a published version.
- **Publication (FR-TT-005/006/010).** `publish_timetable_draft` marks the live version `superseded`, inserts the next version number, copies the live rows outside the draft's scope and the draft's rows, all in one transaction. The partial unique index allows exactly one live version per semester; a failed publish leaves no version behind. Version entries are immutable: the entry trigger refuses an update or delete, and no update policy exists for published rows.
- **Validation before publishing (OQ-034).** `src/lib/timetables/conflicts.ts` checks working days and teaching hours, room availability windows, capacity against the offering's expected size, exam-period occurrences, archived references and overlaps. Any issue blocks publication with a readable list; the database constraints remain the backstop.
- **Version history (FR-TT-007).** Every version records its number, publisher, timestamp, change summary and entry count; superseded versions can be archived and stay in history. The live version cannot be archived without a replacement.
- **Views (FR-TT-008).** `/institution/timetables/views` renders department, faculty, lecturer, group and room views from the live version, with weekday and teaching-week filters. Holiday weeks are labelled from the derived calendar.
- **Import and duplication (FR-TT-004/009).** Timetable CSV import matches by course code, staff number and room/group code, shows a per-row dry run and inserts the whole batch or nothing. Duplicating a draft into another semester re-matches by code and reports every skipped row.
- **Change requests (OQ-036).** A lecturer requests a change to an entry they teach; one open request per entry. Approval builds a department draft of the live version with the proposal applied and publishes a new version; rejection keeps the request and note. Review is scoped to the entry's department.
- **Personal views (FR-TT-011).** `/lecturer/timetable` and `/student/timetable` read only the live version, filtered by the lecturer record or the student's cohort groups. Drafts are invisible to both roles.
- **Screens.** `/institution/timetables` (drafts and versions), `drafts/[id]` (grid, entry form, publish, duplicate, import), `views`, `versions`, `versions/[id]`, `requests`, plus the two personal views. Navigation links point at the module instead of a placeholder.

**Not yet implemented**

- Conflict severity, soft warnings, explanations, suggested resolutions and the conflict report screen — delivered in Phase 7 (§5.5).
- Notifications on publication or change approval (Phase 11); the activity trail records the events.
- Room suitability (room type and feature matching), lecturer availability windows and workload limits at publication (Phases 7 and 9).
- Published timetable entries are not yet part of the facilities utilisation numerator, which still counts ad-hoc bookings only; joining the two needs a shared occupancy view.
- Per-occurrence exceptions (one cancelled week, a single room change) and ICS/PDF export (FR-TT-012) are not built.
- Excel import; only CSV is read.

**Verification performed**

- `npm run db:test` — seven migrations apply with `ON_ERROR_STOP=1`; all six suites pass. Phase 6 coverage: draft creation and scope, entry department derivation, room/lecturer/group overlap rejection inside a draft, another-semester and another-department offerings refused, publishing creates version 1 and copies entries, published rows cannot be edited or deleted, no DELETE grant on versions, duplication copies the re-offered course and reports the skipped row, publishing a second department clashes on the shared room and succeeds after the move while carrying both departments, exactly one live version per semester, archiving a superseded version, the live version refusing to archive, lecturer change request submission and the one-open-request rule, approval producing a new live version with the moved entry, department-admin scope refusal, lecturer draft invisibility, neighbouring-tenant invisibility, anonymous denial, and activity records for publishing and approval.
- `npm run lint` — pass, no warnings.
- `npm run build` — pass; the six institution routes and both personal timetable routes are dynamic.
- Not verified: no hosted Supabase project is attached, so no screen has been exercised signed in; the grid has not been driven in a browser.

## 5.5 Phase 7 report (delivered)

| Field | Value |
| --- | --- |
| Scope | Server-side conflict engine with severity, explanations and ranked suggestions; lecturer availability; weekly workload check; conflict report for drafts and published versions; serialised publication. |
| Migration | `20261129120000_timetable_conflicts.sql` |
| Tests | `scripts/conflict-test.ts`, `supabase/tests/timetable_conflicts.sql` |

**Decisions applied before implementation**

| Open question | Decision |
| --- | --- |
| OQ-038 | Fixed severity tiers. Overlaps, capacity, room availability, hours, exam occurrences, archived references and lecturer unavailability always block; suitability and workload warn by default and each institution may raise them to blocking. |
| OQ-039 | New `lecturer_availability` table with weekly windows per lecturer per semester. No window means unconstrained. |
| OQ-040 | Weekly contact hours against `default_max_contact_hours`; warnings by default, blocking when configured. |
| OQ-041 | The full report is stored in `timetable_versions.validation_report`; drafts recompute it live and again at publication. |
| OQ-042 | Up to three ranked suggestions per conflict with impact notes; nothing is applied automatically. |
| OQ-043 | Soft warnings need an explicit acknowledgement before publication. |
| OQ-044 | Per-semester advisory lock inside the publish transaction plus server revalidation. |

**Implemented**

- **Detection (FR-CONF-001…004).** `src/lib/timetables/conflicts.ts` is a pure, dependency-free engine. It reports room, lecturer and group overlaps, capacity against the offering's expected size, room type and feature suitability, lecturer unavailability, weekly workload above the institution limit, entries outside working days or teaching hours, occurrences inside the exam period, and archived or missing references.
- **Severity (FR-CONF-005).** Every conflict carries a severity (`critical`, `high`, `medium`, `low`) and a `hard` flag. Core rules are always hard; suitability and workload follow `institution_settings.suitability_is_hard` and `workload_is_hard`. Only those two settings exist, so no configuration can publish an overlap.
- **Explanations (FR-CONF-006).** Each conflict names the entries involved and the lecturer, room, group, capacity or date behind it, in plain language rather than a code.
- **Suggestions (FR-CONF-009).** Room suggestions respect capacity, room type, required features, availability and existing bookings; slot suggestions keep the duration, stay inside teaching hours, room availability and lecturer windows, and avoid room/lecturer/group clashes. Group overlaps also offer a split-group note. Suggestions are capped at three and never applied automatically.
- **Report (FR-CONF-010).** The draft screen shows the report for the version publishing would create, including carried live entries. The publish action recomputes it server-side; the stored copy appears on the version screen.
- **Publication (FR-CONF-007/008).** Hard conflicts block with a readable list. Warnings require the acknowledgement checkbox and are recorded with the version. `publish_timetable_draft_internal` takes `pg_advisory_xact_lock` on the semester, so concurrent publications serialise; the exclusion constraints remain the last guard. Change-request approval publishes a version too, so it runs the same check: `loadChangeRequestConflicts` scores the live version with the proposal applied, the approval is refused on hard conflicts or an unacknowledged warning, and the report is stored with the new version. `review_timetable_change_request` rejects a call without a report or with a stale expected live version.
- **Lecturer availability.** New `/institution/timetables/availability` screen for weekly windows, with the same archive/restore behaviour as room availability and RLS scoped to the lecturer's department.
- **Screens.** Conflict report panel on the draft and version screens, warning acknowledgement in the publish form, a conflict report and warning acknowledgement beside each waiting change request, and the availability screen in the timetable navigation.

**Not yet implemented**

- Per-kind severity configuration beyond the two documented switches; the tiers for core rules are deliberately not institution-configurable.
- One-click application of a suggestion, or automatic re-solving (Phase 8 generation owns automated placement).
- Travelling time between rooms, lecturer preference weights and soft "spread across the week" heuristics.
- Conflict report export or a cross-semester conflict dashboard.
- Notifications when publication is blocked or a version is published with warnings (Phase 11).

**Verification performed**

- `npm run test:conflicts` — 14 scenarios pass: clean timetable; room, lecturer and group overlaps; capacity with a larger-room suggestion; suitability as warning and as block; lecturer unavailability with a suggested declared window; no-window unconstrained case; workload warning and block; exam-period occurrence; outside teaching day and non-teaching day; archived room; suggestion cap and contents; holiday week suppressing the exam warning.
- `npm run db:test` — eight migrations apply and all seven suites pass. Phase 7 adds checks for the conflict-policy defaults and switches, availability window overlap rejection and archival, `closes_at > opens_at`, lecturer read-only access, department-scope refusal for another department's lecturer, own-department writes, anonymous denial, the stored report snapshot (counts and conflict array), the advisory lock in the publish function, and the published entry surviving publication.
- `npm run lint` — pass, no warnings.
- `npm run build` — pass; the new availability route builds alongside the existing timetable routes.
- Not verified: no hosted Supabase project, so no screen has been exercised signed in and no conflict has been triggered against a live database. Concurrency was verified structurally (the lock is in the publishing transaction) rather than by racing two live sessions.

## 5.6 Phase 8 report (delivered)

| Field | Value |
| --- | --- |
| Scope | Automatic timetable generation into a scoped draft; hard-constraint enforcement; unplaced-offering reporting; resumable, cancellable runs; replayable run history; soft score. |
| Migration | `20261202120000_timetable_generation.sql` |
| Engine | `src/lib/scheduling/engine.ts` (pure, deterministic) |
| Tests | `scripts/scheduling-test.ts`, `supabase/tests/timetable_generation.sql` |

**Decisions applied before implementation**

| Open question | Decision |
| --- | --- |
| OQ-045 | Weekly demand is the maximum contact hours on the offering's lecturer assignments, else `courses.units` as hours, split into blocks of at most 120 minutes on the slot grid. |
| OQ-046 | The engine runs as resumable Server Action chunks over a persisted run row; each step stores progress and a checkpoint, and the page can cancel between steps. No worker is introduced. |
| OQ-047 | A completed run creates a new draft in its scope and never publishes. |
| OQ-048 | Unplaceable offerings are omitted and reported with blocking constraints; the draft stays partial and publication is refused until each has a slot. |
| OQ-049 | One entry per linked student group with the lead lecturer; no lead lecturer means the offering is unplaced. |
| OQ-050 | Fixed soft criteria and weights: spread across days 35%, group gaps 25%, compact lecturer days 20%, room fit 20%. |
| OQ-051 | Runs are immutable snapshots (input, seed, engine version, result, unplaced list) and can be replayed exactly. |

**Implemented**

- **Engine (FR-GEN-001/002/003).** `src/lib/scheduling/engine.ts` is pure and dependency-free. It orders offerings by constraint pressure, places each demand block greedily with a bounded three-pass repair, and checks lecturer, room and group overlap, capacity, room type and features, room availability, lecturer availability, working days and hours, fixed entries and kept published entries. Soft criteria only affect the 0–100 score. The same input and seed always produce the same plan.
- **Resumable execution (FR-GEN-005).** `scheduleChunk` schedules a bounded number of offerings and returns a serialisable checkpoint. `startGenerationAction` snapshots the input, `advanceGenerationAction` drives one chunk per call, `cancelGenerationAction` stops the run, and reopening the run page resumes from the stored checkpoint. Progress is persisted on the run.
- **Input and replay (FR-GEN-004).** `scheduling_runs` stores the engine version, seed, complete `SchedulingInput`, checkpoint state, result and unplaced list. A trigger protects the snapshot and freezes a finished run, and direct table writes are denied to `authenticated`; only the lifecycle functions write.
- **Draft output (OQ-047).** `complete_scheduling_run` creates a new draft in the run's scope and inserts the result through the Phase 6 entry validation trigger, so semester, scope and overlap rules are the same as for hand editing. No version is touched.
- **Unsatisfiable input (FR-GEN-002).** The result lists each unplaced offering with a reason and up to three blocking constraints (capacity/suitability, availability, remaining clashes, demand spread). `publish_timetable_draft_internal` refuses a generated draft while a recorded unplaced offering has no entry; adding the slot releases the block.
- **Screens.** `/institution/timetables/generate` starts a run and lists recent runs; `/institution/timetables/generate/[runId]` shows live progress, cancellation, the soft-score breakdown, unplaced constraints and a link to the generated draft. Generation is in the timetable navigation.

**Not yet implemented**

- OR-Tools or any external solver; ADR-004 still defers it until Phase 19 benchmarks justify it (FR-GEN-006 is conditional).
- Preferred-slot preferences and configurable soft weights; no preferred-slot data source exists, so the four criteria are fixed.
- Automatic repair across offerings after a failure (the engine retries the same offering three ways, but does not move previously placed offerings to make room for a later one).
- A resumable background worker, retry policy, or queue: a failed chunk is recorded, and the run is restarted by the user.
- Fixed entries inside the scope are copied into the draft and constrain placement, but are not deducted from an offering's weekly demand.
- Generation notifications and scheduled generation (Phase 11).

**Verification performed**

- `npm run test:scheduling` — pass. Ten scenario groups: weekly demand and block splitting, a feasible semester with suitability and the lead lecturer, determinism with the same seed, chunked execution matching a one-shot run, result and score bounds, lecturer availability blocking, capacity rejection, an unstaffed offering, fixed entries copied and respected, and kept published entries constraining the plan with no overlap.
- `npm run db:test` — pass. All nine migrations apply and all eight suites pass. Phase 8 adds run creation with its input and seed, progress checkpoints, completion writing a draft with no version, direct-write denial, immutable input and seed, the unplaced-offering publication guard releasing after a manual slot, cancellation refusing completion, and role, tenant and anonymous boundaries.
- `npm run lint` — pass, no warnings.
- `npm run build` — pass; `/institution/timetables/generate` and `/institution/timetables/generate/[runId]` build with the existing timetable routes.
- Not verified: no hosted Supabase project, so no generation screen has been exercised signed in and no engine has been run against a real semester. The 500-entry/60-second NFR is not benchmarked; the chunk size keeps each step bounded, but no timing was measured.

## 5.7 Phase 9 report (delivered)

| Field | Value |
| --- | --- |
| Scope | Lecturer workload: contact hours from the published timetable, non-teaching hours, three-scope limits, department submission with institution approval, overload warnings and reports. |
| Migration | `20261203120000_lecturer_workload.sql` |
| Logic | `src/lib/workloads/calc.ts`, `src/lib/workloads/data.ts` |
| Tests | `scripts/workload-test.ts`, `supabase/tests/workloads.sql` |

**Decisions applied before implementation**

| Open question | Decision |
| --- | --- |
| OQ-052 | Contact hours are derived from the live published version (teaching weeks, holidays excluded); non-teaching hours are entered manually. |
| OQ-053 | Limits resolve lecturer > faculty > institution. |
| OQ-054 | The published version is the official basis; a draft is shown provisionally. |
| OQ-055 | Non-teaching hours are editable while draft or rejected, frozen once submitted or approved. |
| OQ-056 | Department admins submit; institution admins approve or reject with a reason; approval snapshots both rows. |
| OQ-057 | Approval records the accepted load but does not gate publication. |
| OQ-058 | Overload blocks only when `workload_is_hard`; 90%+ is flagged as approaching. |
| OQ-059 | Lecturers see their own row; admins see scoped data; students see none. |

**Implemented**

- **Schema.** `workload_limits`, `lecturer_workloads`, `workload_submissions` with `workload_status` enum, `resolve_workload_limit`, `set_workload_limit`, `save_non_teaching_hours`, `submit_workload`, `review_workload`, scoped RLS and grants.
- **Pure logic.** `src/lib/workloads/calc.ts` computes contact hours from published entries and teaching weeks, resolves limits, builds rows and summaries, and flags approaching/overloaded lecturers.
- **Data layer.** `src/lib/workloads/data.ts` loads lookups, published entries, holidays and stored rows, and produces the department and lecturer views.
- **Conflict engine.** `src/lib/timetables/conflicts.ts` now uses resolved per-lecturer limits instead of only the institution default.
- **Screens.** `/institution/workloads` for the report, non-teaching hours, submission and approval; `/lecturer/workload` for the lecturer's own figures.
- **Capabilities and navigation.** `manage_workload` extended to department admins; `view_own_workload` added for admins and lecturers.

**Verification performed**

- `npm run test:workloads` — pass. Workload rules assertions.
- `npm run test:conflicts` — pass. Fourteen conflict scenarios.
- `npm run db:test` — pass. All migrations apply and all suites pass, including workloads.
- `npm run lint` — pass, no warnings.
- `npm run build` — pass; `/institution/workloads` and `/lecturer/workload` build.
- Not verified: no hosted Supabase project, so the screens have not been exercised signed in.

## 5.8 Phase 9.5 report (delivered)

| Item | Decision |
| --- | --- |
| Scope | Public sign-up with approval, the platform role split, the 70% shift of setup work, and lecture hold/cancel notices. |
| OQ-060 | Open sign-up for lecturers and students; institutions apply and are activated by a super admin. Invitations stay as an alternative. |
| OQ-061 | Matric number identifies a student; JAMB number is the fallback. `students.jamb_registration_number` is nullable and unique per institution. |
| OQ-062 | Personal email is the credential; the roster identifier is evidence for the claim, never a username. |
| OQ-063 | Sign-up creates a pending request; staff approval matches it to the roster and links the account. |
| OQ-064 | `super_admin` above `platform_staff`; platform memberships carry no institution. |
| OQ-065 | Platform staff run structure, sessions, facilities, generation/conflict triage and roster imports; the institution keeps publishing, workload approval, branding/billing, its own members, roster corrections and read-only access. |
| OQ-066 | Setup is exclusive to platform staff; `institutions.self_service_setup` is the opt-in flag and a trigger enforces it. |
| OQ-067 | Platform staff open any tenant from the platform institution screen; every row is still decided by RLS. |
| OQ-068 | Platform actions are attributed in the tenant's activity trail; no impersonation is introduced. |
| OQ-070 … OQ-075 | Notices are per dated occurrence, separate from the published version, restricted to the class audience, validated against weekday and teaching window, and shown in-app. |
| OQ-079 | Delivered as Phase 9.5, before Phase 10, in one change set. |

**Implemented**

- **Migration** `20261204120000_signups_platform_roles_notices.sql`: renames the platform roles, splits them into two tiers, adds `self_service_setup`, `students.jamb_registration_number`, `signup_requests`, `lecture_notices`, the approval commands, the setup guard and its triggers, and the notice audience helper.
- **Approval commands.** `approve_signup_request` creates a tenant (super admin only) or links a roster record and membership (institution admin or platform staff); `reject_signup_request` records the note. Both coalesce the role check to `false`, so a non-member can never fall through a NULL guard.
- **Platform scope.** `auth_institution_ids()` and `auth_role()` treat platform actors as tenant administrators for every existing policy; `is_platform_actor()` and `is_platform_super_admin()` split the tiers. The Phase 2 membership constraint and unique index now cover both platform roles.
- **Screens.** `/sign-up` with institution, lecturer and student forms (the institution and personal-email credentials, roster identifier, optional JAMB fallback), `/onboarding` status page, `/platform/signups` review queue, `/institution/claims` review queue, `/student` dashboard with lecture notices, notices on `/student/timetable`, and the posting form on `/lecturer/timetable`. Platform institution screens gain “Open this tenant” and the self-service toggle.
- **Capabilities and navigation.** `approve_institutions`, `manage_signups`, `import_roster` and `post_lecture_notice` were added; platform staff hold the tenant setup capabilities; institution admins keep publish, workload, branding, members and read-only; sign-up queues appear in both navigations.
- **JAMB identity.** The student form, CSV import (`jamb_registration_number` column and aliases), validation and duplicate message now carry the fallback identifier.

**Verification performed**

- `bash scripts/db-test.sh` — pass. All eleven migrations apply and all ten suites pass, including the new `signups_and_notices.sql`: metadata → pending request, claimant-only visibility, super-admin-only institution approval, lecturer claim by staff number, student claim by JAMB fallback, cross-tenant refusal, the setup gate with its opt-in flag, platform-staff tenant access, and notice author/audience/date rules with the published entry unchanged.
- `npm run test:conflicts`, `npm run test:workloads`, `npm run test:scheduling` — pass.
- `npm run lint` — pass, no warnings.
- `npm run build` — pass; `/sign-up/*`, `/onboarding`, `/platform/signups`, `/institution/claims` and `/student` are in the route table.
- Not verified: no hosted Supabase project, so none of the new screens has been exercised signed in, and no email was sent. Invitation email still needs a live Resend key.

## 5.9 Phase 10 report (delivered)

| Field | Value |
| --- | --- |
| Scope | A calendar every member can read, the holiday and examination rules kept in one place, and a personal ICS feed that Google Calendar, Outlook and phones can subscribe to. |
| Migration | `20261211120000_calendar_feeds.sql` |
| Logic | `src/lib/calendar/ics.ts`, `src/lib/calendar/feed.ts` |
| Tests | `scripts/calendar-test.ts`, `supabase/tests/calendar_feeds.sql` |

**Decisions applied before implementation**

| Open question | Decision |
| --- | --- |
| OQ-080 | `/shared/calendar` is read-only for every active member. Editing stays on `/institution/academics/calendar`, behind `manage_academics` and the setup rule. |
| OQ-081 | One secret feed link per person per institution. The raw token is shown once and stored only as a SHA-256 hash; issuing a new link revokes the old one, and the owner may revoke at any time. |
| OQ-082 | A feed carries the person's own classes (a student's groups, a lecturer's own entries) from the newest published semester, plus that session's calendar events and the examination window. Admins and platform staff get the calendar only. |
| OQ-083 | Classes skip holiday weeks and stay inside the semester teaching window. Cancelled notices remove the occurrence; a `holds` notice stays as a tentative event. Times are written in UTC with the institution zone declared. |
| OQ-084 | Access follows the membership: a token resolves only while the membership is active, so suspension or revocation stops the feed without touching the link. |
| OQ-085 | Only holidays and the examination window block teaching, under the existing `allow_teaching_in_exams` setting. Registration, deadline and event rows stay informational. |

**Implemented**

- **Schema.** `calendar_feed_tokens` with one live row per person and institution, select-only RLS for the owner, and no direct write grant. `calendar_feed_token_hash`, `create_calendar_feed`, `revoke_calendar_feed` and the definer `resolve_calendar_feed`, which is the only function `anon` may call.
- **Serializer.** `src/lib/calendar/ics.ts` writes RFC 5545 text: escaped values, 75-octet folding, stable UIDs, all-day events with exclusive ends, tentative holds, and a wall-clock-to-UTC conversion that uses the institution's IANA zone.
- **Feed builder.** `src/lib/calendar/feed.ts` resolves the token, picks the newest published semester that has something for the person, expands the weekly pattern across teaching weeks, removes cancelled occurrences and adds the session events.
- **Route.** `GET /feeds/[token]` returns `text/calendar` and never caches it. An unknown, revoked or suspended token returns 404.
- **Screens.** `/shared/calendar` with a semester picker, the session dates, the derived teaching weeks with holiday labels, and the feed panel that creates, copies and revokes the link. Navigation now points "Academic Calendar" here for every role through the new `view_calendar` capability.

**Verification performed**

- `npm run test:calendar` — pass. Escaping, folding, month rollover, Lagos and London time conversion, class and all-day output, ordering and tentative status.
- `npm run db:test` — pass. All twelve migrations apply and all eleven suites pass, including `calendar_feeds.sql`: an inactive member is refused, the token is 64 hex characters with only a hash stored, direct inserts and updates are denied, another tenant sees nothing, `anon` cannot read the table but can resolve a live token, revocation and replacement close the old link, and suspension stops resolution.
- `npm run lint` — pass, no warnings.
- `npm run build` — pass; `/shared/calendar` and `/feeds/[token]` build.
- Not verified: the migration is not applied to the hosted project, so the calendar screen and a real Google Calendar subscription have not been exercised. No feed has been fetched by a calendar app.

## 5.10 Hosted verification sweep (Phases 2–9.5)

**Scope.** Signed-in HTTP checks against the hosted Supabase project on 2026-12-11, using the student, lecturer, institution admin and platform super admin accounts. Every page in Phases 2–10 was requested with a real session cookie: 64 screen checks passed after the fixes below. A temporary second institution ("Southbank Polytechnic") with its own administrator was created for one cross-institution check and deleted afterwards; 13 isolation checks passed.

**Defects found and fixed**

- **Academic administration returned 500 on every screen.** `course_offerings.session_id` is enforced through a composite key on `semesters`, not a direct foreign key to `academic_sessions`. PostgREST could not resolve the `academic_sessions ( name )` embed, so `academicLookups` and `listOfferings` failed. Both queries now read the session name through `semesters ( …, academic_sessions ( name ) )`, which has a direct relationship. Campuses, faculties, departments, sessions, programmes, courses, students, lecturers, groups, offerings and calendar now render.
- **Lecturer and student areas had no application shell.** The four pages under `/lecturer` and `/student` rendered without the sidebar, top bar or tenant switcher. `src/app/lecturer/layout.tsx` and `src/app/student/layout.tsx` now provide the same shell as the institution and shared areas.
- **`/lecturer` was a 404.** The lecturer landing path in `landingPathFor` had no page. A dashboard now shows the week's published classes, class notices and quick links to the timetable, workload and calendar.
- **The institution dashboard was open to every member.** `/institution` used `requireMember`, so students and lecturers saw the admin overview. It now requires `view_institution_dashboard`; other roles are sent to `/no-access`.

**Isolation performed**

- Tenant B's administrator saw only its own institution, members, courses and versions.
- Tenant B could not open Northgate's timetable version by id (404) and read no Northgate rows from `institutions`, `students` or any other table.
- Tenant B could not create a calendar feed for Northgate, and Northgate's admin could not create one for tenant B.
- A forged `acadence.active_institution` cookie on Northgate's admin fell back to Northgate; it did not open tenant B.

**Hosted write-flow checks (2026-12-15)**

- **Booking form (Phase 5) — verified in the browser with real accounts.** The platform admin turned on "Self-service setup" for Northgate and created a Monday availability window for HALL-A (08:00–18:00) through the availability form. The institution admin then booked HALL-A for Monday 2026-09-14, 09:00–11:00, under Computer Science for 5 attendees; the page showed "Booking confirmed." and the booking as Confirmed in the table. The test booking was then cancelled (slot freed, cancelled row kept as history), the availability window was archived (active windows back to 0), and "Self-service setup" was turned OFF again. A data-layer check with a real session also confirmed that an overlapping booking is refused (`23P01`) and an over-capacity booking is refused.
- **Change-request form (Phase 6) — verified in the browser with real accounts.** Lecturer Bola Adeyemi submitted a change request for CSC101 (Thursday 09:00–11:00) from `/lecturer/timetable`; the page showed "Change request submitted. An administrator will review it." The institution admin opened it in `/institution/timetables/requests`: the conflict report listed 1 blocking conflict, the Approve button was disabled ("Blocked by conflicts"), and the test request was rejected with a note. "Change request rejected. The timetable is unchanged." was shown and the live timetable version stayed v1 — no new version was published. The rejected request remains in the decided history, as does the earlier data-layer test request.
- **Workload submission (Phase 9) — sent back.** The waiting submission was not approved: Bola Adeyemi totals 28.0 h against a 20.0 h limit (140.0%, over limit). The institution admin sent it back with the reason "28 h exceeds the 20 h limit." The department must reduce the load or raise the limit before resubmitting. (Workload submission itself was verified through the real UI on 2026-12-11; approval of an in-limit workload was not exercised.)
- **Generation run and completion (Phase 8) — verified in the browser with real accounts:** The institution admin started a generation run for the First Semester (1 offering, 1 room in the snapshot) from `/institution/timetables/generate`; the form created run `4a5b04d9`. That run page stayed at 0% in the cloud browser, so its completion was first confirmed as the same dean account through the same `complete_scheduling_run` RPC the page calls: the run reached `completed` at 100% and created draft `2c8b6a0f` titled “Generated timetable (verification probe)”, later archived with its entries removed (the completed run row remains as history; no live version was published, v1 unchanged). The 0% stall was then diagnosed in the browser: the page never hydrated because the Next.js dev server blocked its own code files for the preview address, so no server action ever ran and the progress loop never started. `next.config.ts` now allows that preview origin for dev assets (`allowedDevOrigins`, alongside the existing server-action allowlist). Rerunning end-to-end through the UI with no manual RPC call then completed on the page itself: run `53f5e106` finished with “Draft written” but placed 0 entries because HALL-A had no availability window. After adding Monday–Friday 08:00–18:00 windows for HALL-A through the availability form, run `c062092e` completed fully in the UI (score 80, “3 entries · 1 of 1 offerings placed · 3 h scheduled of 3 h demanded”) and wrote draft `f59650ce` with three real CSC101 entries in Hall A (Monday 08:00–09:00, Tuesday 09:00–10:00, Wednesday 08:00–09:00, with Bola Adeyemi). A second unarchived generated draft then exposed a fixed-name collision: every generated draft used the title “Generated timetable”, which the unarchived-draft title constraint refuses twice for one semester. Generated drafts now carry the run id in the title, with one retry on that constraint before a run fails. Both test generated drafts were archived, the five availability windows were archived again (active windows back to 0), and “Self-service setup” was turned OFF again.
- **Member invitation (Phase 3) — verified in the browser.** The institution admin invited `invite.check@northgate.test` as Lecturer from `/institution/members`: the page showed “Invitation created. Email delivery is not configured, so share the link below.”, a single-use link was returned once, the pending count became 1, and the invitation was listed with expiry 29 Dec 2026. The test invitation was then revoked; the page showed “Invitation revoked.” and pending invitations returned to 0. Resend email delivery was not configured and was not exercised.
- Still not verified on the hosted project: approving a sign-up claim, and approving a change request (approval publishes a new live version, so it was deliberately not tested against the live timetable).

**Not verified by this sweep**

- Write flows other than the booking, change-request, workload submission, generation and invitation checks above: approving a sign-up claim, and approving a change request (which publishes a new live version).
- Email delivery through Resend, and subscription of a real Google Calendar or Outlook client to a feed.
- The role dashboards still allow an administrator to open `/lecturer` and `/student`; those pages filter by the caller's own record, so no other person's data is shown, but the paths are not role-exclusive.

## 6. Project structure

```
acadence/
├── docs/                       product, engineering and design documentation
├── public/
├── src/
│   ├── app/
│   │   ├── (public)/           public landing page
│   │   ├── (auth)/             sign-in, sign-up (institution/lecturer/student), reset, auth actions
│   │   ├── auth/               callback + confirm route handlers
│   │   ├── institution/        dashboard, members/invitations, settings,
│   │   │                       academics/ (campuses, faculties, departments,
│   │   │                       sessions, programmes, courses, curriculum)
│   │   ├── invite/[token]/     public invitation acceptance
│   │   ├── feeds/[token]/      public ICS calendar feed
│   │   ├── shared/calendar/    read-only calendar and feed links for every member
│   │   ├── no-access/          signed-in account without a membership
│   │   ├── platform/           platform overview, institutions, provisioning, sign-up queue
│   │   ├── onboarding/         application status for a signed-in applicant
│   │   ├── lecturer/           planned (guarded)
│   │   ├── student/            planned (guarded)
│   │   └── api/v1/             planned: integrations and webhooks
│   ├── components/
│   │   ├── ui/                 shadcn primitives
│   │   ├── layout/             rail, sidebar, top bar, shell, tenant switcher
│   │   ├── dashboard/          dashboard widgets
│   │   ├── institutions/       status badges, invite and settings forms
│   │   ├── invite/             acceptance and account-creation forms
│   │   ├── platform/           provisioning form
│   │   └── shared/             submit button, copy field
│   ├── modules/                planned: domain modules
│   ├── services/               planned: cross-module business rules
│   ├── lib/
│   │   ├── supabase/           browser, server and proxy clients
│   │   ├── auth/               session, membership, capability resolution
│   │   ├── institutions/       tenant queries, invitations, validation
│   │   ├── email/              Resend invitation delivery
│   │   ├── validation/         planned: zod schemas
│   │   └── utils.ts
│   ├── config/                 site constants, navigation, env
│   ├── data/                   Phase 1 sample data (to be replaced)
│   └── types/                  database types (generated types in a later phase)
├── supabase/
│   ├── migrations/             tenancy schema + RLS (Phase 2), invitations + activity (Phase 3)
│   ├── seed.sql
│   └── tests/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── .env.example
└── package.json
```

## 7. Git conventions

- Branches: `feat/<scope>`, `fix/<scope>`, `docs/<scope>`, `chore/<scope>`.
- Commits: imperative subject scoped to the change, e.g. `feat(timetables): add draft publish transaction`. No mixed-purpose commits.
- Pull requests state the phase, the requirements addressed (`FR-*`), tests run, and documentation updated.
- `main` is protected: no force pushes, no direct commits; merges require green CI.
- Stable implementations are not overwritten without a recorded justification (ADR or phase report).

## 8. Traceability

| Phase | Requirement groups | Screens |
| --- | --- | --- |
| 1 | NFR-MAINT-001, NFR-RESP-001, NFR-A11Y-001 (shell) | `/` (now the public entry; dashboard moved to `/institution`) |
| 2 | FR-AUTH-001…010 | `/sign-in`, `/forgot-password`, `/reset-password`, `/no-access`, `/institution` |
| 3 | FR-INST-001…010 | `/institution/*`, `/platform/institutions*` |
| 4 | FR-ACAD-001…012 | `/institution/academics/*` |
| 5 | FR-ROOM-001…007 | `/institution/facilities*` |
| 6 | FR-TT-001…012 | `/institution/timetables*`, `/lecturer/timetable`, `/student/timetable` |
| 7 | FR-CONF-001…010 | conflict report, publish dialog |
| 8 | FR-GEN-001…006 | `/institution/timetables/generate`, `/institution/timetables/generate/[runId]` |
| 9 | FR-WL-001…004 | `/institution/workloads`, `/lecturer/workload` |
| 9.5 | FR-AUTH-011…014, FR-INST-011…013, FR-NOT-001…004 | `/sign-up*`, `/onboarding`, `/platform/signups`, `/institution/claims`, `/student`, `/lecturer/timetable` |
| 10 | FR-CAL-001…003 | `/shared/calendar`, `/feeds/[token]` |
| 11–12 | FR-NOT, FR-ATT | notifications, attendance |
| 13–14 | FR-AI-*, FR-DOC-* | `/student/study`, document history |
| 15–16 | FR-AN-*, FR-SUB-* | `/shared/analytics`, `/platform/plans` |

## 9. Revision history

| Version | Date | Author | Change |
| --- | --- | --- | --- |
| 1.0 | 2026-11-23 | Engineering | Roadmap with Phase 1 reported complete |
| 1.1 | 2026-11-24 | Engineering | Phase 2 authentication, memberships and RLS reported |
| 1.2 | 2026-11-25 | Engineering | Phase 2 merged; Phase 3 institution management, invitations and members reported complete pending approval |
| 1.3 | 2026-11-25 | Engineering | Phase 3 merged to `main`; Phase 4 academic structure reported complete pending approval, with people and scheduling records deferred to 4b |
| 1.4 | 2026-11-27 | Engineering | Phase 4b students, lecturers, cohort groups, course offerings, academic calendar and CSV imports reported complete pending approval |
| 1.5 | 2026-11-27 | Engineering | Phase 4b merged to `main`; Phase 5 classroom and facilities management opened |
| 1.6 | 2026-11-27 | Engineering | Phase 5 buildings, rooms, feature catalogue, binding availability, non-overlapping bookings and the utilisation report reported complete pending approval |
| 1.7 | 2026-11-27 | Engineering | Utilisation numerator clipped to the teaching-day availability used by the denominator, with out-of-scope bookings reported as excluded; Phase 5 committed |
| 1.8 | 2026-11-27 | Engineering | Phase 5 merged to `main` |
| 1.9 | 2026-11-28 | Engineering | Phase 6 timetable drafts, grid editing, publication, immutable versions, scoped views, import and change requests reported complete pending approval |
| 2.0 | 2026-11-29 | Engineering | Phase 7 conflict engine, severity tiers, explanations, ranked suggestions, lecturer availability, stored reports and serialised publication reported complete pending approval |
| 2.1 | 2026-11-29 | Engineering | Change-request approval now validates and stores its conflict report before publishing, and refuses a report-free or stale approval |
| 2.2 | 2026-12-02 | Engineering | Phase 8 timetable generation: pure deterministic engine, resumable runs, immutable input/seed/result snapshots, new scoped drafts, unplaced-offering publication guard, generation screens and tests reported complete pending approval |
| 2.4 | 2026-12-07 | Engineering | Phase 9.5 sign-up, platform role tiers, the 70% setup shift, student identity by matric/JAMB with personal-email login, the self-service setup flag and per-occurrence lecture notices reported complete pending approval |
| 2.5 | 2026-12-11 | Engineering | Phase 10 academic calendar: shared read-only calendar, derived teaching weeks with holiday labels, per-person hashed ICS feed links, cancellation and hold handling, membership-bound resolution and tests reported complete pending approval |
| 2.6 | 2026-12-11 | Engineering | Hosted verification sweep of Phases 2–9.5: fixed the academic screens' PostgREST embed, added the lecturer and student shells, added the lecturer dashboard, gated the institution dashboard, and passed 13 cross-institution isolation checks |
| 2.7 | 2026-12-15 | Engineering | Hosted write-flow checks in the browser with real accounts: booking created and cancelled, change request submitted and rejected with approve blocked by conflicts, test data cleaned up, and the over-limit workload (28.0 h vs 20.0 h) sent back instead of approved |
| 2.9 | 2026-12-15 | Engineering | Fixed the 0% generation run page: the dev server blocked its own assets for the preview origin, so hydration and the in-page loop never started; `allowedDevOrigins` added. Rerun end-to-end through the UI with no manual RPC call placed all work (run `c062092e`, score 80, 3 entries in draft `f59650ce`); generated drafts now carry the run id because the fixed draft title collided on the second run. Test drafts and windows archived, self-service OFF again |
| 2.10 | 2026-12-15 | Engineering | Deployed the app to Vercel for team testing. Configured Resend (`RESEND_API_KEY`, `EMAIL_FROM`) and `NEXT_PUBLIC_SITE_URL`; verified Supabase Auth confirmation email delivery end to end. Created the first platform super admin and approved the UNIVERSITY OF ILORIN institution request |
| 2.3 | 2026-12-02 | Engineering | Phase 9 lecturer workload: contact hours from the published timetable, manual non-teaching hours, three-scope limits, department submission with institution approval, approval snapshot, conflict-engine integration, workload screens and tests reported complete pending approval |
