# Acadence — Authentication, Memberships and RLS

> **Document ID:** DBD-002 · **Version:** 1.4 · **Status:** Implemented and tested (Phases 2–9.5) · **Date:** 2026-12-10 · **Owner:** Engineering
> **Related:** [Database Design](DATABASE_DESIGN.md) · [Architecture](../04-architecture/SYSTEM_ARCHITECTURE.md) · [ADR-003](../13-adr/ADR-003-rls-multi-tenancy.md) · [Roadmap](../10-implementation/IMPLEMENTATION_ROADMAP.md)

This document describes how Phase 2 implements authentication, institution memberships and the tenant isolation boundary. It is the reference for every later module: no table is added without RLS and a tenant helper.

## 1. Migrations

| Migration | Contents |
| --- | --- |
| `supabase/migrations/20261123120000_tenancy_core.sql` | Enums (`institution_status`, `membership_role`, `membership_status`), `institutions`, `institution_settings`, `profiles`, `institution_memberships`, `updated_at` trigger, profile-on-signup trigger, tenant helper functions, grants |
| `supabase/migrations/20261123120100_tenancy_rls.sql` | RLS enabled and policies for all four tables; `accept_invitation(uuid)` definer RPC |
| `supabase/migrations/20261124120000_institution_management.sql` | `profiles.email` backfill, `institution_invitations`, `institution_activity`, definer triggers for the activity trail, institution status/slug guard, `create_invitation`, `invitation_preview`, `accept_invitation_token`, RLS and grants |
| `supabase/migrations/20261204120000_signups_platform_roles_notices.sql` | Phase 9.5: platform roles `super_admin`/`platform_staff`, `pending_approval` membership status, `institutions.self_service_setup`, `students.jamb_registration_number`, `signup_requests`, `lecture_notices`, `approve_signup_request`, `reject_signup_request`, `post_lecture_notice`, `list_active_institutions`, `institution_can_self_serve`, `auth_can_read_lecture_notice`, setup guards, RLS and grants |
| `supabase/migrations/20261226130000_staff_signup_and_invitation_columns.sql` | Adds `staff` to `membership_role` and `signup_kind`, `signup_requests.staff_type`, invitation `claimed_at`/`declined_at` columns, and updates the pending-invitation unique index for declined invitations |
| `supabase/migrations/20261226130100_staff_signup_and_invitation_flow.sql` | Staff sign-up approval (teaching staff match the lecturer roster; non-teaching staff get the `staff` role), the 3-institution-admin cap, invitation accept/reject/claim functions, and updated `invitation_preview` |

Migrations are additive and idempotent where PostgreSQL allows (`create table if not exists`, `drop policy if exists`). Apply them with the Supabase CLI against a project or a local stack:

```bash
supabase link --project-ref <project-ref>
supabase db push
```

`supabase/seed.sql` is intentionally empty until Phase 3 defines institutional seed data; the first institution admin is created through the platform provisioning flow.

## 2. Identity model

- `auth.users` owns credentials and sessions. Supabase Auth is the only writer.
- `public.profiles` holds display data, one row per auth user, created by the `on_auth_user_created` trigger. Users may edit only their own row.
- `public.institution_memberships` is the **authoritative role record**. A user's role is never stored on `profiles`, so changing a role never requires touching identity data.
- Role is scoped to an institution. `institution_id` is `NULL` only for `super_admin` and `platform_staff`, enforced by `memberships_institution_required`.
- A partial unique index (`memberships_one_platform_role`) allows at most one platform membership per user, whichever of the two platform roles it is.
- `institutions.self_service_setup` (default `false`) decides whether the institution's own administrators may change its academic structure and facilities. Platform staff may always change them.
- `faculty_id` and `department_id` narrow a membership to a scope; at most one may be set.

### Roles

| Role | Tenant scope | Purpose |
| --- | --- | --- |
| `super_admin` | All institutions | Approves and provisions institutions, manages platform roles, runs setup for any tenant |
| `platform_staff` | All institutions | Runs academic structure, sessions, facilities, timetable generation and rosters for any tenant |
| `institution_admin` | One institution | Publishes timetables, approves workload, branding, billing, members; setup only when self-service is on |
| `faculty_admin` | One faculty | Faculty-level academic and scheduling administration |
| `department_admin` | One department | Department courses, groups and timetables |
| `staff` | One institution | Non-teaching staff: academic calendar and AI assistant |
| `lecturer` | Own teaching | Personal timetable, workload, AI assistant |
| `student` | Own enrolment | Personal timetable, AI assistant |

Membership `status` (`invited`, `active`, `pending_approval`, `suspended`, `revoked`) is separate from role: only `active` memberships grant access. `accepted_at` records invitation acceptance. `pending_approval` marks a sign-up claim that staff have not reviewed yet.

Platform actors satisfy the tenant policies without a policy rewrite: for `super_admin` and `platform_staff`, `auth_role()` reports `institution_admin` and `auth_institution_ids()` reports every institution.

## 3. Helper functions

All helpers are `SECURITY DEFINER` with `search_path = public` so policies never recurse through the tables they protect.

| Function | Returns |
| --- | --- |
| `auth_institution_ids()` | Active institution IDs for the current user |
| `auth_role(institution)` | The caller's active role inside one institution |
| `auth_department_ids(institution)` | Department scope IDs for the caller |
| `is_platform_admin()` | Whether the caller holds an active platform membership (either platform role) |
| `auth_is_super_admin()` | Whether the caller is the active `super_admin` |

Use `(select auth.uid())` in policies rather than a bare `auth.uid()` so PostgreSQL evaluates it once per statement.

## 4. Policy matrix

| Table | Select | Insert | Update | Delete |
| --- | --- | --- | --- | --- |
| `institutions` | Member of the institution, or platform admin | Platform admin | Institution admin of that institution, or platform admin | Platform admin |
| `institution_settings` | Member of the institution, or platform admin | Settings row created by trigger | Institution admin, or platform admin | — (cascades with institution) |
| `profiles` | Self; institution admins for their members; platform admin | Self | Self | — (cascades with auth user) |
| `institution_memberships` | Self; institution admins of that institution; platform admin | Platform admin, or institution admin limited to their institution and non-platform roles | Platform admin; institution admin (no self-service role changes) | Platform admin; institution admin (never self) |

Invitation acceptance is deliberately **not** an UPDATE policy: it goes through `public.accept_invitation(uuid)` (see §4.1).

Deliberate restrictions:

- An institution admin cannot grant or promote to `platform_admin` — both the insert and update policies reject it.
- An institution admin cannot remove their own membership.
- No table grants access to `anon`; unauthenticated reads return zero rows.
- The service-role key is server-only and never used by application request paths.

### 4.1 Invitation acceptance without policy recursion

An RLS policy that queries the table it protects recurses: PostgreSQL re-applies the policy to the policy's own subquery and aborts with `infinite recursion detected in policy for relation "institution_memberships"`. The first revision of the update policy compared the new role against the existing row with a subquery on `institution_memberships`, which produced exactly that failure on every update attempt.

The fix removes all self-references:

- `memberships_update` now grants UPDATE only to platform admins and institution admins, and its `WITH CHECK` also rejects `role = 'platform_admin'`.
- A member activates their own invitation through `public.accept_invitation(p_membership_id uuid)`, `SECURITY DEFINER` with a pinned `search_path`. It updates only a row whose `user_id` equals `auth.uid()` and whose status is `invited`, sets `accepted_at`, returns the new status, and raises `P0002` otherwise. Execute is granted to `authenticated` and revoked from `public`/`anon`.
- No policy on any table queries its own relation. This is asserted statically in the test suite.

Reproduction: reinstating the old policy in a scratch database and running one UPDATE as a member returns `infinite recursion detected in policy for relation "institution_memberships"`; the committed policy completes the same UPDATE.

### 4.2 Invitation tokens (Phase 3, OQ-003)

Accounts are invitation-only. `public.institution_invitations` holds one row per issued invitation:

| Column | Notes |
| --- | --- |
| `institution_id` | Tenant the invitation belongs to; cascades with the institution |
| `email` | Normalised lower-case address; must match the accepting account |
| `role` | CHECK restricts to institution-grantable roles (`institution_admin` … `student`); platform roles can never be invited |
| `token_hash` | SHA-256 of the raw token, unique. The raw token is returned once and never stored or logged |
| `expires_at` | Default 14 days, constrained to 1–60 days by the creation function |
| `accepted_at`, `revoked_at`, `claimed_at`, `declined_at` | One live invitation per address per institution, enforced by a partial unique index that ignores accepted, revoked and declined rows. `claimed_at` records an acceptance before the person has an account; `declined_at` records a rejection |

`SECURITY DEFINER` functions own the flow, so no policy reads its own table and no broad UPDATE right exists:

1. `create_invitation(p_institution, p_email, p_role, p_expires_in_days default 14) returns text` — authorises platform admin or that institution's active institution admin, rejects duplicates and existing members, generates two v4 UUIDs as the token, stores only its hash, returns the raw token. The authorisation check coalesces `auth_role()`: for a non-member it returns `NULL`, and `not (false or null)` evaluates to `NULL`, which would silently skip the guard. A school may have at most 3 institution admins; pending institution-admin invitations count toward the limit (`P0003`), and a trigger on `institution_memberships` enforces the same cap for direct inserts and role changes.
2. `invitation_preview(p_token) returns table(institution_id, institution_name, institution_slug, email, role, state, expires_at, claimed_at, has_account)` — callable by `anon`; possession of the token is the only requirement. `has_account` only says whether the invited address already has an account.
3. `claim_invitation_token(p_token)` and `decline_invitation_token(p_token)` — callable by `anon` or `authenticated`: record acceptance before an account exists, or reject the invitation. A declined invitation frees the address for a new invitation.
4. `accept_invitation_token(p_token) returns uuid` — requires an authenticated user whose `auth.users.email` equals the invited address, locks the invitation row, rejects accepted/declined/revoked/expired tokens, checks the institution-admin cap, then creates or reactivates the membership and consumes the token in one transaction. It also completes a previously claimed invitation after sign-up and email confirmation.

RLS on `institution_invitations` allows select/insert/update/delete only to platform administrators or that institution's institution admin; the invited user never reads the table directly and cannot mutate it. `institution_activity` is select-only for those administrators (plus support operators scoped to the institution); rows are written exclusively by definer triggers on institutions, memberships, invitations and settings, attributed to `auth.uid()`.

Email delivery uses Resend when `RESEND_API_KEY` is configured (`EMAIL_FROM` overrides the sender). Without a key the invitation is still created and the one-time link is returned to the inviter — the fallback is explicit in the UI, never a silent failure.

### 4.3 Sign-up, claims and setup ownership (Phase 9.5)

- `public.signup_requests` holds unauthenticated applications: `institution`, `staff` and `student` (older `lecturer` rows remain valid). Staff sign-up stores `staff_type` (`teaching` or `non_teaching`). A sign-up that carries an invitation token skips the `signup_requests` row because the invitation grants the role. No table grants `anon` a read or write; the `SECURITY DEFINER` commands are the only entry points and are granted to `anon`.
- `approve_signup_request(uuid)` and `reject_signup_request(uuid)` are restricted to `manage_signups` holders (`super_admin`, `platform_staff`). Only the super admin may approve an `institution` request: it creates the tenant and makes the applicant its `institution_admin`.
- A roster claim is matched on staff number, matriculation number or the institution-unique `students.jamb_registration_number`. Approval links the auth user and creates the membership; a claim never grants access before approval. A JAMB-only student claim with no roster match is refused until the student's matriculation number is on the roster, and a duplicate link error names the identifier the claimant used.
- `guard_institution_setup` triggers run `SECURITY INVOKER` on the structural tables, so `current_user` is the API role. They refuse writes from an institution member when `self_service_setup` is false, and never block platform actors or migrations.
- `post_lecture_notice(...)` is open to the lead lecturer of an offering and to department and institution administrators. A notice records a dated occurrence and never changes a published timetable; `auth_can_read_lecture_notice()` limits reads to that offering's students and staff.

The UI follows the same rules: the academics and facilities screens read the flag from `getAuthContext().selfServiceSetup` and replace every create, edit, archive and import control with a notice when setup is platform-owned. `/platform/institutions/new` and the status controls redirect or hide for `platform_staff`.

### 4.4 Academic scopes (Phase 4)

Academic records repeat the tenant rule and add one level of role scope. Reads are open to every active member of the institution; writes go through `public.can_manage_academic_unit(p_institution, p_faculty, p_department)`:

| Role | May write |
| --- | --- |
| `institution_admin` | Any record in their institution, including campuses and sessions |
| `faculty_admin` | Their own faculty, and departments/programmes/courses whose faculty is theirs |
| `department_admin` | Their own department, and programmes/courses in it |
| everyone else | Nothing (read-only) |

The helper is `SECURITY DEFINER` and resolves the caller's role with `auth_role()`, so no policy reads a table it protects. Hierarchy consistency is enforced separately by composite `(institution_id, id)` foreign keys on every parent reference — a policy cannot be relied on to stop a foreign key from pointing at another tenant, and the constraint does it unconditionally, including for `service_role`.

DELETE is deliberately absent: no academic table has a DELETE policy, and `authenticated` is granted only `select, insert, update`. Archiving sets `archived_at`; restoring clears it. `public.log_academic_event()` records `academic.<entity>.created|updated|archived|restored` in `institution_activity` for every change, attributed to `auth.uid()`.

## 5. Application session flow

1. `src/proxy.ts` (Next.js 16 proxy convention, formerly middleware) calls `updateSession`, which asks Supabase Auth to revalidate the cookie and returns the user. Approved sign-ups land on `/onboarding`, which forwards them to `/platform` or their workspace.
2. Unauthenticated requests to `/institution`, `/platform`, `/lecturer`, `/student` or `/no-access` are redirected to `/sign-in?next=…`.
3. Authenticated requests to `/sign-in` or `/forgot-password` are redirected to `/onboarding`.
4. `requireUser()` resolves the user; `requireMember()` additionally requires an active membership and redirects membership-less users to `/no-access`; `requireCapability()` guards a specific permission.
5. `getAuthContext()` loads all active memberships with their institution, selects the primary membership, and derives capabilities from `ROLE_CAPABILITIES`.

The proxy refreshes cookies but never authorises data access on its own: RLS remains the enforcement boundary.

### Routes

| Route | Access |
| --- | --- |
| `/` | Public landing page |
| `/sign-in`, `/forgot-password`, `/reset-password` | Public (redirect away when signed in) |
| `/sign-up`, `/sign-up/institution`, `/sign-up/lecturer`, `/sign-up/student` | Public applications and roster claims |
| `/onboarding` | Signed in; shows the review state of the applicant's request |
| `/auth/callback`, `/auth/confirm` | Public route handlers that establish a session from an email link |
| `/institution` | Active member of an institution |
| `/no-access` | Signed in, no active membership |
| `/platform`, `/lecturer`, `/student` | Reserved for Phases 3+; guarded by the proxy |

### Capabilities

`src/lib/auth/capabilities.ts` maps each role to capabilities (`manage_members`, `manage_timetables`, `view_analytics`, …). Server routes call `requireCapability`; navigation items declare a `capability` and the sidebar filters to what the signed-in role may use. Capabilities are a convenience layer for UX, never a substitute for RLS.

### Password reset and verification

- Reset requests call `resetPasswordForEmail` with a redirect to `/auth/callback?next=/reset-password`, which exchanges the PKCE code for a session before the new password is set.
- Email templates that use token hashes can link to `/auth/confirm?token_hash=…&type=recovery&next=/reset-password` instead.
- Reset requests always report success, so the form cannot enumerate accounts.
- `NEXT_PUBLIC_SITE_URL` should be set in deployed environments so email links point at the canonical origin.

## 6. Verification

`npm run db:test` applies the harness, both migrations and the isolation suite to a disposable PostgreSQL cluster:

```bash
npm run db:test
# PG_BIN=/path/to/postgresql/bin npm run db:test
```

- `supabase/tests/harness.sql` reproduces the Supabase surface the migrations need — `anon`/`authenticated`/`service_role` roles, `auth.users`, and an `auth.uid()` reading `request.jwt.claims` — and is test-only.
- `supabase/tests/tenancy_isolation.sql` seeds two institutions (Alpha, Beta), two institution admins, a lecturer, a student, an invited user, a new user and a platform admin, then runs every assertion under `SET ROLE authenticated` with a JWT subject so only RLS decides visibility.
- `scripts/db-test.sh` creates, seeds, tests and destroys the cluster; nothing touches a real project.

The suite covers: tenant read isolation both ways, cross-tenant update/delete attempts, cross-tenant inserts, platform-role escalation, self-deletion, invited-user visibility, invitation acceptance (own vs. someone else's), capability to provision and remove members inside the tenant, platform-admin cross-tenant reads, `anon` denial, and the static no-self-reference policy guard.

`supabase/tests/institution_management.sql` adds Phase 3 coverage: platform provisioning, institution status/slug guard rejection for institution admins, invitation authorisation (own tenant vs. cross-tenant vs. lecturer), duplicate and existing-member rejection, platform-role invitation rejection, token preview by `anon`, rejection for the wrong account, successful acceptance and membership activation, single-use enforcement, revocation and re-invitation, per-tenant activity visibility, and `anon` denial. `test.expect_error(sql, sqlstate, message)` runs as the caller so RLS and column guards still apply.

`supabase/tests/academic_structure.sql` adds Phase 4 coverage: institution, faculty and department administrator scope; cross-tenant inserts refused and cross-tenant updates filtered to zero rows; a composite FK rejecting a campus from another institution; duplicate codes; session and semester date rules; a shared course linked to two programmes; archive and restore recorded in the activity trail; the missing DELETE privilege; platform cross-tenant visibility; and `anon` denial.

Verified on PostgreSQL 16.15: all four migrations apply with `ON_ERROR_STOP=1`, and all three suites pass (`npm run db:test`).

## 7. Known gaps

- The migrations have been proven on a local PostgreSQL 16 cluster with a Supabase-compatible auth shim, not on a hosted Supabase project. Before relying on it in production, run `supabase db push` and complete a browser sign-in, invitation-acceptance and password-reset cycle on the deployed origin.
- Vitest/Playwright application tests and CI wiring are still pending; `db:test` is not yet part of a pipeline.
- Invitation links and access were verified in SQL, not against a hosted Supabase project; Resend delivery has not been exercised with a live API key.
- `/lecturer` and `/student` landing pages are still pending (guards exist, pages do not).
- MFA, session revocation policy and auth rate limiting are handled in Phase 18 (security hardening).

## 8. Revision history

| Version | Date | Author | Change |
| --- | --- | --- | --- |
| 1.0 | 2026-11-24 | Engineering | Phase 2 authentication, membership and RLS implementation |
| 1.1 | 2026-11-24 | Engineering | Removed membership policy recursion via `accept_invitation`; added isolation tests and disposable-Postgres verification |
| 1.2 | 2026-11-25 | Engineering | Added Phase 3 invitation tokens, activity trail, status guard and their isolation suite |
| 1.3 | 2026-11-25 | Engineering | Added Phase 4 academic write scopes, composite tenant keys, archive-only removal and the academic suite |
| 1.4 | 2026-12-10 | Engineering | Phase 9.5: `super_admin`/`platform_staff` split, `pending_approval`, sign-up requests and claims, JAMB identity, self-service setup guard, lecture notices, and matching UI gates |
