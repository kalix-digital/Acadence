# Orvia — Complete UI/UX Specification

> **Document ID:** UX-COMP-001 · **Version:** 1.5 · **Status:** Draft for design handoff · **Date:** 2026-12-26 · **Owner:** Design
> **Sources:** [`ORVIA_UI_UX_Blueprint.pdf`](ORVIA_UI_UX_Blueprint.pdf) · [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) · [`SCREEN_INVENTORY.md`](SCREEN_INVENTORY.md) · [`PRD.md`](../03-requirements/PRD.md) · [`SRS.md`](../03-requirements/SRS.md) · [`SYSTEM_ARCHITECTURE.md`](../04-architecture/SYSTEM_ARCHITECTURE.md)
> **Purpose:** One document a designer can use to design the complete Orvia website without inventing anything. Every route, layout, copy, component and state below is taken from the product requirements and the implemented application.

---

## 1. How to use this document

1. Read sections 2–10 first. They define the brand, tokens, shell, components, responsive rules, states and accessibility that apply to every screen.
2. Read section 11 (navigation and journeys) before designing any page, so links and routes stay consistent.
3. Section 12 lists every route in the application, grouped by area. Each entry gives the route, page title, allowed roles, purpose, layout, exact copy, components, states and actions.
4. Section 13 is the build order and handoff checklist.
5. Where a page is implemented, the source file path is given so the designer can open it for field-level detail. Copy shown in quotes is exact.

---

## 2. Product identity

| Field | Value |
| --- | --- |
| Name | Orvia |
| Category | Academic technology platform |
| Tagline | One connected academic space |
| Hero headline | Make campus life work smarter. |
| Hero supporting copy | Timetables, learning, attendance and campus communication — connected in one place for students, lecturers, tutors and institution administrators. |
| Primary markets | Nigerian universities, polytechnics and colleges; international expansion later |
| Delivery | Multi-tenant responsive web application (desktop, tablet, mobile web) |
| Core promise | One connected academic space. Students manage their academic day; lecturers manage teaching activity; tutors provide learning support; institution administrators oversee the platform. |

---

## 3. Brand and visual system (from Orvia blueprint)

### 3.1 Design concept

Modern premium SaaS · Responsive web · Light-first interface. The interface should feel calm, dependable and premium — not like a collection of disconnected portals.

### 3.2 Design principles

1. Clarity before decoration.
2. Role-based navigation.
3. Strong hierarchy.
4. Accessible contrast.
5. Responsive layouts.
6. Clear empty, loading and error states.
7. Privacy-aware handling of student records.

### 3.3 Core colour tokens

| Name | Hex | Use |
| --- | --- | --- |
| Midnight Navy | `#101B35` | Primary brand / navigation |
| Electric Blue | `#356DFF` | Primary actions / links |
| Cloud White | `#F5F7FC` | Page background |
| Slate Navy | `#18243D` | Dark surfaces / sidebar |
| Teal | `#16B8A6` | Success / progress |
| Body Text | `#17233B` | Main text |
| Muted Text | `#69758B` | Secondary text |
| Border | `#E5EAF2` | Dividers / card edges |

Colour balance: 60% Cloud White / light neutral surfaces, 25% Midnight Navy / dark structural areas, 10% Electric Blue / primary actions, 5% Teal / positive states. Avoid using all accents at equal strength.

### 3.4 Extended tokens (implemented, from design system)

These CSS variables live in `src/app/globals.css` and are consumed by Tailwind. Values are dark theme with light theme in brackets.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--background` | `#060c19` | `#f3f6fc` | App canvas |
| `--card` | `#0d1729` | `#ffffff` | Cards, panels, tables |
| `--popover` | `#0f1b30` | `#ffffff` | Menus, tooltips, chart tooltips |
| `--foreground` | `#e8eefc` | `#0b1220` | Primary text |
| `--muted-foreground` | `#8ba0c0` | `#5a6b86` | Secondary text, axis labels |
| `--primary` | `#3b82f6` | `#2563eb` | Primary action, active nav, focus ring |
| `--secondary` / `--accent` | `#152239` / `#17263f` | `#e7eefb` / `#e6effe` | Hover surfaces, chips |
| `--border` | `#1a2740` | `#dbe4f3` | Dividers, card rings |
| `--destructive` | `#ef4444` | `#dc2626` | Errors, critical conflicts |
| `--chart-1…5` | `#3b82f6`, `#22d3ee`, `#a78bfa`, `#34d399`, `#fbbf24` | same hues, darker | Series, status, categories |
| `--sidebar` | `#091323` | `#ffffff` | Navigation surfaces |

Semantic status mapping: success `chart-4` (Teal), warning `chart-5`, info `chart-1`, danger `destructive`, neutral `muted`.

Two decorative treatments are part of the identity: `dashboard-surface` (soft blue radial wash behind content) and `glass-panel` (translucent blurred top bar).

### 3.5 Typography

- Headings: **Space Grotesk** or **Manrope**, semibold.
- Interface / body: **Inter**, regular / medium.
- Mono: **Geist Mono** for IDs, codes and table numerics.
- Scale: page title 24/32 semibold · section title 16/22 medium · body 14/20 · table 14 · caption 12 · micro-label 10–11 uppercase with 0.14em tracking.
- Numerals in metrics use tabular spacing; figures are semibold, labels regular and muted.
- No text below 12 px in content areas; 10–11 px is reserved for tracked labels and badges.

### 3.6 Spacing, radius, elevation

| Property | Value |
| --- | --- |
| Spacing scale | 4 px base (Tailwind); card padding 16–24 px; section gaps 16–20 px |
| Radius | `--radius: 0.85rem`; cards and panels 14–16 px, controls 10–12 px, pills full |
| Elevation | Cards: 1 px ring (`ring-border/70`) and no heavy shadow; primary surfaces shadow only where emphasis is required (banner) |
| Density | Comfortable: 40 px row height tables, 36–40 px inputs and buttons |

### 3.7 Iconography

Lucide icons, consistent stroke weight. Icon-only controls always have an accessible name.

---

## 4. Layout shell (authenticated screens)

```
┌────┬──────────────┬───────────────────────────────────────────────┐
│icon│  sidebar     │  top bar: breadcrumbs · search · theme · bell │
│rail│  256 px      │           notifications · profile             │
│64px│              ├───────────────────────────────────────────────┤
│    │              │  content: max 1500 px, 16–24 px gutter,       │
│    │              │  dashboard-surface wash                       │
└────┴──────────────┴───────────────────────────────────────────────┘
```

- Icon rail — hidden below `lg`; logo tile, six destination icons with tooltips, avatar at the bottom.
- Sidebar — hidden below `lg` (available via the mobile sheet); collapsible groups (Workspace, Academic, People, Administration); active item marked with a blue inset bar; planned modules show a `P#` phase chip and are non-committal links.
- Top bar — sticky, 64 px, translucent; mobile menu trigger, breadcrumbs, search with ⌘K hint, theme selector, notifications dropdown with unread dot, account menu with institution switching.
- Content — page header (micro-label context line + title + status badge), then card sections.

---

## 5. Component inventory

All primitives are shadcn/ui (Radix) in `src/components/ui/`. Composite components are shared and reused; a module must not fork them.

| Layer | Components | Location |
| --- | --- | --- |
| Primitives | Button, Card, Badge, Input, Avatar, Separator, DropdownMenu, Progress, Tooltip, Sheet, Skeleton, ScrollArea, Table | `src/components/ui/` |
| Layout | IconRail, SidebarNav, Topbar, DashboardShell, ThemeToggle, ThemeProvider | `src/components/layout/`, `src/components/` |
| Dashboard | WelcomeBanner, StatCard, TimetableActivityChart, RoomUtilisation, ConflictPanel, UpcomingEvents, WorkloadPanel, RecentActivity | `src/components/dashboard/` |
| Shared | PageHeader, DataTable, FilterBar, EmptyState, ErrorState, ConfirmDialog, StatusBadge, FormField, ImportWizard, Pagination | `src/components/shared/` |

Component rules:

- Every data surface implements **loading** (Skeleton), **empty** (EmptyState with next action), **error** (ErrorState with retry) and **success** (toast or inline confirmation) states.
- Destructive actions require a confirmation dialog naming the entity.
- Status is always conveyed by text as well as colour.
- Charts use chart tokens only; the tooltip uses `--popover`.

Suggested component library (from blueprint): Buttons (primary/secondary/tertiary/destructive) · inputs and selects · tabs · badges · cards · data tables · timetable event tile · course card · notification item · modal/drawer · breadcrumbs · pagination · charts · upload control · profile/avatar · toast and alert.

---

## 6. Responsive rules

| Breakpoint | Layout |
| --- | --- |
| < 640 px | Single column; rail hidden; sidebar via sheet; charts full width with 220 px min height; bottom nav for 4–5 frequent student destinations |
| 640–1023 px | Two-column card grid; top bar condensed; tables drop low-priority columns |
| 1024–1439 px | Rail + sidebar + content; dashboard 2-column charts |
| ≥ 1440 px | Full 3-column dashboard rows, content capped at 1500 px |

Tables use horizontal scroll rather than truncating critical data below `md`. Mobile tap targets ≥ 44 px. Admin and lecturer navigation can use a drawer with clear section groupings.

---

## 7. System states (required on every relevant page)

- Loading: use skeletons for cards and tables.
- Empty: explain why there is no data and provide a next action.
- Error: state what failed and offer retry or support.
- Success: concise confirmation with a link to the result.
- Permission denied: explain access scope without revealing restricted data.
- Offline / poor network: preserve unsent work where safe and show sync status.

---

## 8. Accessibility (WCAG 2.2 AA)

- Text contrast ≥ 4.5:1 (muted text ≥ 4.5:1 on card surfaces), non-text ≥ 3:1.
- Every icon-only control has an accessible name; charts have a text summary or data table alternative.
- Form fields use labels, `aria-describedby` for errors, and never rely on placeholder text alone.
- Keyboard: no traps; menus and dialogs restore focus; skip link to main content.
- Colour is never the sole indicator of severity or status.
- 200% zoom and 320 px reflow remain usable.
- Reduced-motion support; captions / transcripts for media.

---

## 9. User groups and roles

| Role | Scope | Core responsibilities |
| --- | --- | --- |
| Platform Super Admin | Platform | Provision/suspend institutions, manage plans, platform analytics, support |
| Support Operator | Platform, read-mostly | Assist onboarding, inspect audit logs, cannot change academic data |
| Institution Admin | One institution | Institution profile, campuses, memberships, settings, subscriptions, institution analytics |
| Faculty Admin | One or more faculties | Faculties, departments, programmes, courses, faculty timetables and approvals |
| Department Admin | One or more departments | Courses and offerings, groups, lecturer assignment, drafts, conflict resolution |
| Lecturer | Own assignments | View own timetable and workload, request changes, approve own AI documents |
| Student | Own registration | View own published timetable, notifications, own attendance |
| Tutor | Own profile | Profile, availability, sessions and learner requests |

---

## 10. Primary user journeys

- J1 Institution onboarding: Super Admin provisions institution → assigns Institution Admin → Institution Admin configures profile, campuses, faculties, departments, academic session and settings → imports or creates courses, students, lecturers, rooms → invites staff. Done when the dashboard shows real counts and a draft timetable can be created.
- J2 Semester timetable publication: Department Admin creates a draft for a semester → assigns offerings, lecturers, groups and rooms → conflict engine validates → hard conflicts resolved → Faculty Admin reviews → publishes (versioned). Done when version is visible to students/lecturers and no critical conflicts remain.
- J3 Timetable change request: Lecturer submits a change request for an entry → Department/Faculty Admin reviews impact (conflicts recomputed) → approves → new version published, notifications sent, audit recorded.
- J4 Conflict resolution: Admin opens conflict report → sees severity, explanation, affected entries → applies a suggested resolution or edits manually → revalidates → publishes.
- J5 Student self-service: Student signs in → sees today's classes and full personal timetable → receives change notification → downloads/prints. Student never sees other students' data.
- J6 AI study material: Student requests a study guide for a course → server checks credits and entitlement → generation stored with source references → PDF available in document history; lecturer may review/approve.
- J7 Subscription renewal: Institution Admin views plan usage → renews subscription → payment reference recorded → limits updated; expired plan restricts premium features after grace period.

---

## 11. Navigation and user journeys (from Orvia blueprint)

### 11.1 Global journey map

| Entry | Identity / access | Role workspace | Task destinations |
| --- | --- | --- | --- |
| Home → Platform → Solutions → Institutions | Sign in / Join institution → Verify → Role | Student dashboard | Timetable → Course → AI learning → Attendance → Tutor support |
| Home → For educators | Sign in / Invite → Verify staff identity | Lecturer dashboard | Courses → Teaching timetable → Attendance → Materials → Announcements |
| Home → Become a tutor | Apply → Review / verification → Activate | Tutor dashboard | Profile → Availability → Requests → Sessions → Feedback |
| Home → For institutions → Request demo | Institution onboarding → Admin verification | Admin console | Setup → Users → Courses → Timetable → Reports → Governance |

### 11.2 Navigation rules

- The Orvia logo always returns to the role workspace home after login.
- Global search searches only within the user's authorised scope.
- Breadcrumbs show location in deep workflows.
- Notifications deep-link to the relevant class, course, attendance item or admin task.
- Keep sign-out and account controls consistently placed.

### 11.3 Mobile navigation

Compact top bar and bottom navigation for the 4–5 most frequent student destinations (Home, Timetable, Courses, AI, Profile). Less frequent functions under "More". Admin and lecturer navigation can use a drawer with clear section groupings.

### 11.4 Student navigation (from blueprint)

Overview · My timetable · Courses · AI learning · Attendance · Tutors · Announcements · Messages · Profile and settings.

### 11.5 Lecturer navigation (from blueprint)

Overview · My courses · Teaching timetable · Attendance · Course materials · Announcements · Student queries · Profile.

### 11.6 Admin navigation (from blueprint)

Institution overview · Academic sessions · Faculties/departments · Programmes and levels · Courses · Timetable publishing · Users and roles · Tutor approvals · Attendance policy · Announcements · Reports · Integrations · Audit log · Settings.

### 11.7 Platform navigation (implemented)

Platform overview · Institutions · Sign-up requests. Super admin only: Provision institution, status controls.

### 11.8 Subdomain routing (implemented)

Orvia is multi-tenant. Each institution gets its own subdomain (`{slug}.domain`). The middleware (`src/proxy.ts`) enforces where pages may live.

- **Available on subdomains (institution-specific):** `/`, `/sign-in`, `/sign-up` and `/sign-up/*` (rewritten to `/sign-up/{slug}` for unauthenticated visitors), `/sign-up/staff`, `/sign-up/student`, `/sign-up/lecturer`.
- **Domain (apex) only:** `/register-institution`, `/forgot-password`, `/reset-password`, `/get-started`, `/sign-up/confirm-email`, `/onboarding`, `/no-access`. On a subdomain these redirect to the apex host.
- **Authenticated users:** a platform (super admin) user on a subdomain is redirected to the apex `/platform`. A non-platform user on the wrong subdomain is redirected to their own subdomain. An authenticated user on the apex is redirected to their institution subdomain for protected routes.
- **Sign-in / sign-up on the apex** remain available for platform users and first-time visitors; they are not domain-only.
- **Super admin password reset** happens on the apex domain only.

---

## 12. Page specifications

Every route in the application. Each entry: route, title, roles, purpose, layout, key copy, components, states, actions. Source file path given for field-level detail.

### 12.0 Scope and status

- **Implemented routes** are those with a `Source` file path. They exist in the codebase and the copy above is taken from them. Field-level detail (form fields, columns, filters, empty states) is now filled in for every implemented route.
- **Planned routes** have no `Source` file path. They are not implemented yet. They are listed in section 12.10 with their intended shape taken from `SCREEN_INVENTORY.md` and the PRD. A designer should treat them as placeholders: define layout and components, but do not invent field-level behaviour beyond what the inventory and PRD state.
- **Merged routes** (for example `/faculty/timetables`, `/department/timetables`, `/department/workloads`, `/lecturer/requests`) are not separate screens; they are served by the routes named in the inventory. They are not given their own entries here.
- **Planned** status in `SCREEN_INVENTORY.md` is the source of truth for what is not yet built. Where the inventory and this spec disagree on implementation status, the presence or absence of a `Source` path in this spec wins, because this spec was written against the codebase.
- **Setup gate (Phase 9.5):** academics and facilities screens render their lists for every permitted role, but create, edit, archive and CSV import controls appear only when the caller may change them (platform staff always; institution members only when `institutions.self_service_setup` is true). The database enforces the same rule with `guard_institution_setup` triggers.

### 12.1 Public and authentication

#### `/` — Public landing
- **Title:** (none; hero headline is the title)
- **Roles:** Public
- **Source:** `src/app/(public)/page.tsx`
- **Layout:** Sticky navy header (logo, nav links, Sign in, Get started). Main: hero (2 columns: copy + sample dashboard card), capability cards (4), how-it-works + trust (2 columns), footer.
- **Header nav (desktop):** Platform, Solutions, Institutions, Resources. Mobile: hamburger menu with same links + Sign in + Get started (closes on tap, outside click, Escape).
- **Hero:** Badge "One connected academic space". H1 "Make campus life work smarter." Supporting: "Timetables, learning, attendance and campus communication — connected in one place for students, lecturers, tutors and institution administrators." Buttons: "Explore Orvia" (primary) and "Sign in" (outline). Note: "New institutions start with a verified onboarding request. Students and staff join through an invitation or approved institution code."
- **Sample dashboard card:** Label "Your academic overview" + "Sample data" badge. Stats: Today's classes 4, Pending tasks 3, Attendance 92%. Next: "Digital systems · 10:00 AM". Lines: 09:00 • Computer architecture, 11:00 • Digital systems, 14:00 • Engineering mathematics.
- **Capability cards:** Timetable ("Publish semester timetables with lecturer, room and group conflicts caught before students see them."), AI learning ("Explain concepts, summarise notes and generate practice questions from authorised course material."), Attendance ("Traceable, auditable session attendance for students, lecturers and administrators."), Tutor support ("Verified tutors, availability, booking and session feedback in one place.").
- **How it works:** H2 "How it works". Steps: Institution setup: profile, faculties, sessions, programmes and courses. User onboarding: invite or approved self-registration, then role confirmation. Daily academic workspace: timetable, courses, AI learning, attendance and messages.
- **Trust and governance:** H2 "Trust and governance". Body: "Institution-level data isolation, role-based access, audit trails for changes, secure exports and privacy-aware handling of student records." Badges: Row-level security, Least-privilege roles, Audit log.
- **Footer:** "{APP_NAME} · One connected academic space." Links (text, not navigation): About, Contact, Help, Privacy, Terms, Sign in, Get started.

#### `/get-started` — Get started (choice)
- **Title:** Get started
- **Roles:** Public
- **Source:** `src/app/(auth)/get-started/page.tsx`
- **Layout:** Auth background (light blue gradient, wave shapes, campus building illustration). Top bar: logo left, "Back to Sign In" pill right. H1 "Get started with Orvia". Body: "Choose how you want to begin. Register your institution or join one that is already on Orvia."
- **Choice card:** White card with two link cards. "Register a school" (Building2 icon) — "Create a new institution account. A platform super admin reviews and activates it." Links to `/register-institution`. "Join a school" (UsersRound icon) — "Sign up as staff or as a student at an institution that is already on Orvia." Links to `/sign-up`.
- **Below choices:** "OR" divider, then info banner: "New institutions start with a verified onboarding request. Staff and students join through an invitation or approved institution code."
- **Footer:** "Already have an account? Sign in." Footer: "{APP_NAME} | One connected academic space."
- **Entry points:** Homepage "Get started" buttons (header, mobile menu, footer) link here.

#### `/sign-in` — Sign in
- **Title:** Sign in
- **Roles:** Public
- **Source:** `src/app/(auth)/sign-in/page.tsx`, `sign-in-form.tsx`
- **Layout:** Auth card. H1 "Sign in to Orvia". Body: "Use your personal email address. Staff and students may sign up with their roster identifier; institutions are activated after platform approval."
- **Error alert (link):** "That link is invalid or has expired. Request a new one below."
- **Form:** email/student ID, password, forgot password, help link. Next step: role-aware workspace.
- **Footer links:** "New to Orvia? Create an account". Note: "Your role and institution are confirmed after review. Signed in with no membership yet? You will see your application status instead of an empty dashboard."

#### `/sign-up` — Create an account (chooser)
- **Title:** Create an account
- **Roles:** Public
- **Source:** `src/app/(auth)/sign-up/page.tsx`
- **Layout:** H1 "Create an Orvia account". Body: "First choose your institution. Then sign up as staff or as a student on that institution's page. Institutions register separately."
- **List:** Active institutions as cards (Building2 icon, name, "Sign up as staff or as a student at this institution."). If none: "No active institutions are available yet."
- **Supabase not configured banner:** "Supabase is not configured yet, so sign-up cannot complete in this environment."
- **Links:** "Register a new institution", "Already have an account? Sign in."

#### `/sign-up/[slug]` — Sign up at an institution
- **Title:** Sign up
- **Roles:** Public
- **Source:** `src/app/(auth)/sign-up/[slug]/page.tsx`
- **Layout:** H1 "Sign up at {institution.name}". Body: "Choose the account that fits you."
- **Cards:** Staff ("Sign up as teaching staff or non-teaching staff with your staff number."), Student ("Claim your student record with your matriculation or JAMB registration number.").
- **Footer:** "Already have an account? Sign in. Choose another institution."

#### `/sign-up/staff` — Staff sign-up
- **Title:** Staff sign-up
- **Roles:** Public
- **Source:** `src/app/(auth)/sign-up/staff/page.tsx` + `sign-up-form.tsx`
- **Layout:** SignUpForm kind="staff". Fields: institution, staff type (teaching/non-teaching), staff number, personal email, password. Invite token handling redirects students to student form.

#### `/sign-up/student` — Student sign-up
- **Title:** Student sign-up
- **Roles:** Public
- **Source:** `src/app/(auth)/sign-up/student/page.tsx`
- **Layout:** SignUpForm kind="student". Fields: institution, matriculation number (or JAMB fallback), programme, personal email, password.

#### `/sign-up/lecturer` — Redirect
- Redirects to `/sign-up/staff` (with institution param if present).

#### `/sign-up/institution` — Redirect
- Redirects to `/register-institution`.

#### `/sign-up/confirm-email` — Confirm your email
- **Title:** Confirm your email
- **Roles:** Public (token)
- **Source:** `src/app/(auth)/sign-up/confirm-email/page.tsx`
- **Layout:** MailCheck icon. H1 "Sign-up received". Body depends on invited flag.
- **Steps (3):** 1 "Confirm your email first" (link sent to email; cannot continue until confirmed). 2 "Your invited role is assigned" / "Wait for request approval" (approval copy per kind). 3 "Sign in to continue".
- **Kind copy:** student "Your student request is waiting for approval..."; staff "Your staff request is waiting for approval..."; lecturer "Your staff request is waiting for approval..."; institution "Your institution application is waiting for approval..."
- **Buttons:** "Go to sign in", "Back to sign-up". Note: "If you do not see the email, check your spam or junk folder. The confirmation link expires, so use it soon."

#### `/register-institution` — Register an institution
- **Title:** Register an institution
- **Roles:** Public
- **Source:** `src/app/(auth)/register-institution/page.tsx`
- **Layout:** SignUpForm kind="institution". Fields: institution name, slug, type, admin credentials.

#### `/forgot-password` — Reset password
- **Title:** Reset password
- **Roles:** Public
- **Source:** `src/app/(auth)/forgot-password/page.tsx`
- **Layout:** H1 "Reset your password". Body: "Enter the email address on your account and we will send a single-use reset link." Form: email. Link: "Back to sign in".

#### `/reset-password` — Choose a new password
- **Title:** Choose a new password
- **Roles:** Public (token)
- **Source:** `src/app/(auth)/reset-password/page.tsx`
- **Layout:** H1 "Choose a new password". Body: "Your reset link signs you in for this change only. After updating, you will be taken to your dashboard." Form: new password. Link: "Back to sign in".

#### `/onboarding` — Your application
- **Title:** Your application
- **Roles:** Signed-in applicant
- **Source:** `src/app/onboarding/page.tsx`
- **Layout:** Context line "Orvia · account application". H1 "Hello, {name}". Body: "Your account exists, but access is granted after review. This page shows every application tied to {email}."
- **Empty state:** Card "No application found" — "If you were invited by email, open the invitation link again. Otherwise start a fresh application." Buttons: "Start an application", sign out.
- **Per request card:** Icon by status (ShieldCheck approved, XCircle rejected, Clock pending). Title = kind label (Institution account / Staff access / Student access). Description: institution name + staff type + identifier. Badge: Waiting for review / Approved / Rejected / Cancelled.
- **Pending copy:** institution "A platform super admin reviews new institutions before they are activated." else "Your institution reviews roster claims. Nothing else is needed from you."
- **Approved copy:** "Approved. Refresh this page or sign in again to enter your workspace."
- **Reviewer note:** "Reviewer note: {note}".
- **Footer:** "Sign in again", sign out.

#### `/no-access` — No institution access / Access denied
- **Title:** No institution access
- **Roles:** Signed-in user without membership
- **Source:** `src/app/no-access/page.tsx`
- **Layout (no membership):** Icon ShieldAlert (amber). H1 "No institution yet". Body: "You are signed in as {email}, but this account has no active membership yet. Lecturers and students can apply from the sign-up page; an institution may apply and is activated by the Orvia platform team. Either way, nothing is visible until access is approved."
- **Blocks:** "Ask for an invitation" (send exact sign-in address to faculty/institution admin), "Check your application" (link to /onboarding), "Already invited?" (open invitation link from email).
- **Memberships found note** if any.
- **Buttons:** sign out, "Back to home".
- **Access denied variant:** Icon ShieldAlert (red). H1 "Access denied". Body: "Your role ({role label}) cannot open that page. Return to your dashboard to continue." Buttons: "Back to dashboard", sign out.

#### `/invite/[token]` — Accept invitation
- **Title:** Accept invitation
- **Roles:** Invited user (public token)
- **Source:** `src/app/invite/[token]/page.tsx`
- **Layout:** Orvia logo + card. Context line = institution name. H1 "You have been invited as {roleLabel}". Email line with Mail icon.
- **Invalid states:** "Invitations are not available yet" (Supabase not configured), "This invitation link is not valid", "Invitation already used / declined / no longer active" with reasons.
- **Pending invitation actions:** Accept or reject now. If no account: "You do not have an account yet. After you accept, you will sign up as {kind} and confirm your email. Your role is assigned automatically after you confirm." Buttons: accept (label varies: "Accept and sign in" / "Accept and sign up as {kind}") + "I already have an account".
- **Signed-in matching email:** "Signed in as {email}. Accepting adds {institution} to your account as {role}." Auto-accept if claimed. Else decision form + "An administrator can change your role later."
- **Signed-in non-matching email:** alert "You are signed in as {x}, but this invitation was issued to {y}. Sign out and sign in with the invited address." Buttons: sign out, "Sign in with another account".
- **Footer note:** "Access is by institutional invitation only."
### 12.2 Platform administration

#### `/platform` — Platform overview
- **Title:** Platform overview
- **Roles:** Platform admin
- **Source:** `src/app/platform/page.tsx`
- **Layout:** Context "Platform administration". H1 "Orvia platform". Buttons: "All institutions", "Provision institution" (super admin only).
- **Stat cards (4):** Institutions, Active members, Pending invitations, Active institutions.
- **Card "Institutions":** table columns Institution, Status, Members, Created (first 6). Empty: provision message (super admin) or "No institutions yet. The platform super admin provisions them."
- **Card "Recent platform activity":** list of events (summary, action badge, timestamp). Empty: "No activity recorded yet."

#### `/platform/institutions` — Institutions
- **Title:** Institutions
- **Roles:** Platform admin
- **Source:** `src/app/platform/institutions/page.tsx`
- **Layout:** H1 "Institutions". Subtitle varies by role. Button "Provision institution" (super admin).
- **Card:** "{n} institution(s)". Table columns: Institution, Type, Status, Active members, Created. Empty state with dashed border: "No institutions yet" + "The platform super admin provisions them and invites each institution administrator." + provision button.

#### `/platform/institutions/new` — Provision institution
- **Title:** Provision institution
- **Roles:** Super admin
- **Source:** `src/app/platform/institutions/new/page.tsx`
- **Layout:** Breadcrumb "Institutions". H1 "Provision an institution". Body: "The institution is created as pending with default academic settings. Invite its first administrator from the institution page, then activate it."
- **Card "Institution profile":** form (InstitutionForm). Description: "Names, slugs and branding can be refined later by the institution administrator."

#### `/platform/institutions/[id]` — Institution detail
- **Title:** Institution
- **Roles:** Platform admin
- **Source:** `src/app/platform/institutions/[id]/page.tsx`
- **Layout:** Breadcrumb "Institutions". H1 = institution name + status badge + slug badge. Subtitle: "{type} · {timezone} · created {date}".
- **Actions:** "Open this tenant" (submit). "Self-service setup" checkbox + Save. Status messages for created/updated/error.
- **Sections:** Status (current + Activate/Suspend/Archive buttons for super admin; else note), Profile (type, timezone, brand colour, accent colour), Invite a member (InviteForm), Administrators (list with role + status), Pending invitations (list with expiry), Activity (list).

#### `/platform/signups` — Sign-up requests
- **Title:** Sign-up requests
- **Roles:** Super admin, platform staff
- **Source:** `src/app/platform/signups/page.tsx`
- **Layout:** Context "Platform administration". H1 "Sign-up requests". Body: "Institution applications are approved by the super admin. Teaching staff claims are matched against the imported roster, non-teaching staff are approved directly, and student claims are reviewed by the institution."
- **Card "Institution applications":** table columns Institution, Applicant, Submitted, Decision. Empty: "No institution is waiting."
- **Card "Roster claims":** table columns Kind, Institution, Identifier, Applicant, Decision. Empty: "No claims are waiting."
- **Actions:** Approve / Reject buttons per row. "Super admin only" badge for institution approvals when not super admin.

### 12.3 Institution workspace

#### `/institution` — Institutional overview (dashboard)
- **Title:** Dashboard
- **Roles:** Institution admin (and scoped admins)
- **Source:** `src/app/institution/page.tsx`
- **Layout:** Context "{institution} · {role}". H1 "Institutional overview". Badge "Phase 2 · authenticated · sample metrics".
- **Sections:** WelcomeBanner (greeting + institution), StatCards (students, lecturers, active courses — value, delta, context), TimetableActivityChart (published vs draft per month), RoomUtilisation (donut with centre average), ConflictPanel (severity-coded list), UpcomingEvents (calendar timeline), WorkloadPanel (contact hours vs limit), RecentActivity table (actor, action, scope, time, status).

#### `/institution/settings` — Institution settings
- **Title:** Institution settings
- **Roles:** Institution admin
- **Source:** `src/app/institution/settings/page.tsx`
- **Layout:** Breadcrumb "Dashboard". H1 "Institution settings" + status badge. Subtitle: "Provisioned {date}. Status and slug are managed by Orvia platform administrators."
- **Card "Profile and branding":** InstitutionProfileForm. Description: "Shown to your members across the institution workspace."
- **Card "Academic defaults":** InstitutionSettingsForm. Description: "Applied by the timetable engine in later phases. Changes here take effect immediately for new scheduling work."

#### `/institution/members` — Members and roles
- **Title:** Members and roles
- **Roles:** Institution admin
- **Source:** `src/app/institution/members/page.tsx`
- **Layout:** Breadcrumb "Dashboard". H1 "Members and roles". Subtitle: "{n} member(s) · {m} pending invitation(s) in {institution}."
- **Card "Invite someone":** InviteForm (compact). Description: invite any person as any role; single-use link; at most 3 institution admins; email via Resend or link returned.
- **Card "Members":** table columns Member, Role, Status, Joined, Actions. Role editable via dropdown + Save (except self). Actions: Suspend/Reactivate, Remove.
- **Card "Pending invitations":** list with email, role, expiry, Revoke button. Empty: "No pending invitations."

#### `/institution/claims` — Sign-up claims
- **Title:** Sign-up claims
- **Roles:** Institution admin, platform staff
- **Source:** `src/app/institution/claims/page.tsx`
- **Layout:** Context "People". H1 "Sign-up claims". Body: "Staff and students who signed up with an identifier. Teaching staff claims must match the lecturer roster; non-teaching staff and student claims are reviewed by the institution."
- **Card "Pending claims":** table columns Kind, Identifier, Applicant, Submitted, Decision. Empty: "No claim is waiting." Actions: Approve / Reject.

#### `/institution/academics` — Academic administration
- **Title:** Academic administration
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/page.tsx`
- **Layout:** Breadcrumb "Dashboard". H1 "Academic administration". Body: "The structure every timetable, room booking and attendance record will point at. Records are archived, never deleted."
- **Link:** "Review programme requests".
- **Stat grid (12):** Students, Lecturers, Student groups, Offerings, Calendar events, Programmes, Courses, Sessions, Semesters, Campuses, Faculties, Archived courses.
- **Card "The hierarchy":** ordered list of levels (Institution → Campus (optional) → Faculty → Department → Programme / Course → Curriculum link → Student / Lecturer / Group → Course offering).
- **Grid of section cards (11):** Campuses, Faculties, Departments, Sessions, Programmes, Courses, Students, Lecturers, Groups, Offerings, Calendar events — each with icon, label, description.
- **Card "Recent changes":** list of academic activity entries. Empty: "No academic changes yet."

#### `/institution/academics/campuses` — Campuses
- **Title:** Campuses
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/campuses/page.tsx`
- **Layout:** Academics back link + nav. H1 "Campuses". Body: "Optional sites. A faculty may belong to one campus, but single-site institutions can skip campuses entirely."
- **Card add/edit:** "Add campus" / "Edit campus". Codes unique within institution.
- **List card:** search toolbar. Table columns: Campus, Code, Address, Added. Empty: "No campuses yet." / "No archived campuses."

#### `/institution/academics/faculties` — Faculties
- **Title:** Faculties
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/faculties/page.tsx`
- **Layout:** H1 "Faculties". Body: "Faculties sit at institution level and may optionally belong to a campus. A faculty administrator only manages their own faculty."
- **Card add/edit:** "Add faculty" / "Edit faculty". Table columns: Faculty, Code, Campus, Added.

#### `/institution/academics/departments` — Departments
- **Title:** Departments
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/departments/page.tsx`
- **Layout:** H1 "Departments". Body: "Every department belongs to exactly one faculty. Faculty administrators manage their own departments; department administrators manage their own."
- **Card add/edit:** "Add department" / "Edit department". Table columns: Department, Code, Faculty, Campus, Added.

#### `/institution/academics/sessions` — Sessions and semesters
- **Title:** Sessions and semesters
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/sessions/page.tsx`
- **Layout:** H1 "Sessions and semesters". Body: "Sessions run for a full academic year; semesters split a session into teaching and examination periods. Timetabling in later phases is scoped to a semester."
- **Two cards:** sessions (add/edit + table columns Session, Dates, Status) and semesters (add/edit + table columns Semester, Session, Teaching, Examinations, Status).

#### `/institution/academics/programmes` — Programmes
- **Title:** Programmes
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/programmes/page.tsx`
- **Layout:** H1 "Programmes". Body: "A programme belongs to one department. The courses it requires are linked from the courses screen, so a shared course is never duplicated per programme."
- **Card add/edit:** "Add programme" / "Edit programme". Table columns: Programme, Code, Department, Faculty, Level, Years.

#### `/institution/academics/courses` — Courses and curriculum
- **Title:** Courses and curriculum
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/courses/page.tsx`
- **Layout:** Two cards. "Add course"/"Edit course" (codes unique within the institution). Course table columns: Course (code, title), Department (department, faculty), Units, Level, Room (required room type). Search by title or code; filter archived; pagination. "Add to a programme"/"Edit curriculum entry" card links an existing course to a programme (a course can belong to several programmes). Curriculum table columns: Programme (code, name), Course (code, title), Level, Requirement. Empty: "No courses yet." / "No archived courses." / "No curriculum entries yet." / "No archived curriculum entries."

#### `/institution/academics/offerings` — Course offerings
- **Title:** Course offerings
- **Roles:** Department admin
- **Source:** `src/app/institution/academics/offerings/page.tsx`
- **Layout:** Body: "An offering is one course in one semester: a coordinator, the lecturers who teach it, and the student groups that attend. Timetabling in Phase 6 schedules offerings." H1 "Course offerings".
- **Card "Add offering"/"Edit offering":** "A course is offered once per semester, and the semester must belong to the chosen session."
- **Offerings table columns:** Course (code · units, title, department), Session and semester, Coordinator, Teaching (lecturer count, group count), Status. Filters: search by course, filter by semester, archived. Empty: "No course offerings yet." / "No archived offerings."
- **Card "Assign a lecturer"/"Edit lecturer assignment":** "An offering can have several lecturers; one is the lead." Table columns: Offering, Lecturer (name, staff number), Role, Contact hours. Empty: "No lecturer assignments yet." / "No archived assignments."
- **Card "Link a student group"/"Edit offering group":** "Groups link an offering to the cohorts that attend it." Table columns: Offering, Student group (code, name). Empty: "No groups linked yet." / "No archived group links."

#### `/institution/academics/students` — Student roster
- **Title:** Students
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/students/page.tsx`
- **Layout:** Body: "A student record exists before any account does: import or enter the roster now, and link each person to an account when they accept an invitation." Card "Add student"/"Edit student": "Matriculation numbers are unique across the institution. An email is optional, but unique when given." Card "Import students": CSV upload, check every row, then import; existing matriculation numbers and addresses are detected before anything is written.
- **Table columns:** Student (matric number, first/last name), Programme (code, name), Level, Contact (email, phone), Status. Filters: search, programme, level, archived. Empty: "No students yet." / "No archived students."

#### `/institution/academics/lecturers` — Lecturer roster
- **Title:** Lecturers
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/lecturers/page.tsx`
- **Layout:** Body: "Teaching staff belong to a department. Like students, a lecturer is recorded before an account is linked." Card "Add lecturer"/"Edit lecturer": "Staff numbers are unique across the institution; an email is optional, but unique when given." Card "Import lecturers": CSV upload, check every row, then import; existing staff numbers and addresses are detected before anything is written.
- **Table columns:** Lecturer (staff number, title + first/last name), Department (department, faculty), Contact (email, phone), Status. Filters: search, department, archived. Empty: "No lecturers yet." / "No archived lecturers."

#### `/institution/academics/groups` — Student groups
- **Title:** Student groups
- **Roles:** Department admin
- **Source:** `src/app/institution/academics/groups/page.tsx`
- **Layout:** Body: "A group is a cohort: programme, level and session. Membership is many-to-many, so a student can sit in a cohort group and a lab group at the same time." Card "Add group"/"Edit group": "Group codes are unique in the institution. Several groups may share a cohort, e.g. Group A and Group B."
- **Groups table columns:** Group (code, name), Cohort (programme code · Level, session), Members (count), Expected (expected size). Empty: "No student groups yet." / "No archived groups."
- **Card "Add a student to a group"/"Edit membership":** "A membership can be archived and restored without touching the student's record." Memberships table columns: Student (name), Matriculation, Level. Filter by group. Empty: "No memberships yet." / "No archived memberships."

#### `/institution/academics/calendar` — Academic calendar (admin)
- **Title:** Academic calendar
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/calendar/page.tsx`
- **Layout:** Body: "Events belong to a session and may be narrowed to one semester. Teaching weeks are derived from the semester's teaching window and the holidays covering it — they are never stored." Card "Add event"/"Edit event": "Holidays, registration windows, examination periods, deadlines and general events all live here."
- **Events table columns:** Event (title, description), Kind (holiday/registration/teaching/examination/deadline/event), Dates (start – end), Session (session, semester or whole session). Filters: search, session, archived. Empty: "No calendar events yet." / "No archived events."
- **Card "Teaching weeks":** derived from chosen semester's teaching dates; a week covered by a holiday event is not counted. Shows "{n} teaching weeks out of {m} in {semester}." Empty: "Create a semester to derive its teaching weeks." / "This semester has no teaching window recorded."

#### `/institution/academics/programme-requests` — Programme requests
- **Title:** Programme requests
- **Roles:** Academic admin
- **Source:** `src/app/institution/academics/programme-requests/page.tsx`
- **Layout:** Context "Academics". H1 "Programme requests". Body: "Students requested programmes that are not on the list yet. Approving adds the programme to the institution and links it to the student."
- **Card "Pending requests":** table columns Title, Submitted, Decision. Empty: "No request is waiting." Approve requires selecting a department.
### 12.4 Facilities

#### `/institution/facilities` — Classrooms & facilities
- **Title:** Classrooms & facilities
- **Roles:** Facilities admin, department admin
- **Source:** `src/app/institution/facilities/page.tsx`
- **Layout:** H1 "Classrooms & facilities". Body: "Every room belongs to a building on a campus, and every booking is checked against the room's capacity, its availability window and the bookings already in place."
- **Facilities nav:** overview, buildings, rooms, features, availability, bookings, utilisation.
- **Stat grid (5):** Buildings, Rooms, Seats, Features, Upcoming bookings.
- **Section cards (6):** Buildings, Rooms & equipment, Feature catalogue, Availability, Bookings, Utilisation — each with title + description.
- **Card "How conflicts are prevented":** explains half-open ranges, exclusion constraint, triggers for capacity/semester/availability.

#### `/institution/facilities/buildings` — Buildings
- **Title:** Buildings
- **Roles:** Facilities admin
- **Source:** `src/app/institution/facilities/buildings/page.tsx`
- **Layout:** H1 "Buildings". Body: "Buildings sit on a campus. If the institution has no campus yet, the first building creates a Main campus automatically."
- **Card add/edit:** "Add building" / "Edit building". Table columns: Building, Code, Campus, Added.

#### `/institution/facilities/rooms` — Rooms
- **Title:** Rooms
- **Roles:** Facilities admin
- **Source:** `src/app/institution/facilities/rooms/page.tsx`
- **Layout:** H1 "Rooms". Body: "Classrooms, lecture halls, laboratories, studios and seminar rooms share one list, using the same room types courses require."
- **Card add/edit:** "Add room" / "Edit room". Card "Room equipment". Table columns include room, type, capacity, features.

#### `/institution/facilities/features` — Room features
- **Title:** Room features
- **Roles:** Facilities admin
- **Source:** `src/app/institution/facilities/features/page.tsx`
- **Layout:** H1 "Room features". Body: "The institution keeps its own catalogue — projectors, laboratory benches, hearing loops — so equipment can be filtered and checked rather than described in a note."
- **Card add/edit:** "Add feature" / "Edit feature".

#### `/institution/facilities/availability` — Room availability
- **Title:** Room availability
- **Roles:** Facilities admin
- **Source:** `src/app/institution/facilities/availability/page.tsx`
- **Layout:** H1 "Room availability". Body: "A booking must fit inside one of these windows. A room with no window in a semester cannot be booked, which is also what makes the utilisation report meaningful."
- **Card add/edit:** "Add availability window" / "Edit availability window". Windows of one room may not overlap on the same day.
- **List:** filter by semester or room. Empty: "No windows yet."

#### `/institution/facilities/bookings` — Room bookings
- **Title:** Room bookings
- **Roles:** Facilities admin, department admin
- **Source:** `src/app/institution/facilities/bookings/page.tsx`
- **Layout:** H1 "Room bookings". Body: "Bookings are confirmed immediately. The database refuses a slot that overlaps a confirmed booking, exceeds the room's capacity, falls outside the semester or sits outside the room's availability."
- **Card "Book a room":** create booking form.
- **List:** table columns When, Room, Purpose, Department, Attendees, Status. Filters: semester, room, status. Empty: "No bookings yet." Confirmed bookings can be cancelled.

#### `/institution/facilities/utilisation` — Room utilisation
- **Title:** Room utilisation
- **Roles:** Facilities admin
- **Source:** `src/app/institution/facilities/utilisation/page.tsx`
- **Layout:** H1 "Room utilisation". Empty state if no semester: "Create a semester in academic administration first: utilisation is measured over a semester's teaching weeks."
- **Card:** booked hours over available hours per room, for one semester. Stats + per-room figures.
### 12.5 Timetables

#### `/institution/timetables` — Timetable management
- **Title:** Timetable management
- **Roles:** Department/faculty admin
- **Source:** `src/app/institution/timetables/page.tsx`
- **Layout:** H1 "Timetable management". Body: "Drafts are working documents; publishing snapshots one into an immutable version. A new version supersedes the live one, which stays in history."
- **Timetables nav:** overview, views, versions, availability, requests, generate.
- **Card "Create a draft":** TimetableDraftForm. Description: "A department or faculty draft publishes into the semester's live version while keeping every other scope's entries."
- **Card "Drafts":** toggle Active/Archived, semester selector. Table columns: Draft, Scope, Semester, Entries, Status. Empty: "No drafts for this semester yet." / "No archived drafts." Actions: Open, Archive/Restore.
- **Card "Versions":** Table columns Version, Status, Entries, Published, Summary. Empty: "Nothing published for this semester yet."

#### `/institution/timetables/drafts/[id]` — Timetable draft
- **Title:** Timetable draft
- **Roles:** Department/faculty admin
- **Source:** `src/app/institution/timetables/drafts/[id]/page.tsx`
- **Layout:** H1 = draft title + status badge. Subtitle: session/semester · scope (department/faculty/whole institution) · live version or "nothing published yet".
- **Archived banner:** "This draft is archived. Restore it from the drafts list before editing or publishing."
- **Cards:** Week grid (drag to move; empty "No entries yet. Add the first one below, or import a CSV."), Edit/Add entry form (Offerings limited to draft's semester; room/lecturer/group cannot be double-booked inside one draft), Conflict report (recomputed on server; hard conflicts block publication), Publish (replaces live version or creates version 1), Duplicate into another semester (re-matches by code), Draft details (scope changes which part of live version this draft replaces), Entries table (columns Entry, Day and time, Room, Lecturer, Group), Import entries (dry run reports problems; writes all or none).

#### `/institution/timetables/views` — Timetable views
- **Title:** Timetable views
- **Roles:** Scoped admin
- **Source:** `src/app/institution/timetables/views/page.tsx`
- **Layout:** H1 "Timetable views". Body: "Every view reads the same live version. Week and day filters narrow the grid without changing the timetable."
- **Card:** selector for view (by department/faculty/lecturer/group/room), entity, day, week. Shows "{n} entries". Holiday warning. TimetableGrid. Empty: "No entries in this view." / "Publish a draft to make this view available."

#### `/institution/timetables/versions` — Version history
- **Title:** Timetable version history
- **Roles:** Scoped admin
- **Source:** `src/app/institution/timetables/versions/page.tsx`
- **Layout:** H1 "Version history". Body: "Published versions are immutable. A new publication supersedes the live version and keeps every earlier snapshot."

#### `/institution/timetables/versions/[id]` — Timetable version
- **Title:** Timetable version
- **Roles:** Scoped admin
- **Source:** `src/app/institution/timetables/versions/[id]/page.tsx`
- **Layout:** H1 "Version {n}" + status badge. Immutable snapshot + stored conflict report.

#### `/institution/timetables/availability` — Lecturer availability
- **Title:** Lecturer availability
- **Roles:** Department/faculty admin
- **Source:** `src/app/institution/timetables/availability/page.tsx`
- **Layout:** H1 "Lecturer availability". Body: "Weekly windows per lecturer per semester. Conflict detection treats an entry outside them as a hard conflict, and suggested slots stay inside them."
- **Card add/edit:** "Add availability window" / "Edit availability window". Table "Windows". Empty: "No availability windows for this filter."

#### `/institution/timetables/requests` — Change requests
- **Title:** Timetable change requests
- **Roles:** Department/faculty admin
- **Source:** `src/app/institution/timetables/requests/page.tsx`
- **Layout:** H1 "Change requests". Body: "A lecturer asks for one published entry to move. Approval checks the change against the same conflicts as a normal publication, records the report, and publishes a new version; the old version stays in history."
- **Card "Waiting for review":** "{n} open request(s). Approving is refused while the report lists a blocking conflict." Empty: "Nothing waiting. Requests raised by lecturers appear here."
- **Card "Decided":** table columns Entry, Requested change, Requester, Status, Reviewed. Empty: "No decisions yet."

#### `/institution/timetables/generate` — Timetable generation
- **Title:** Timetable generation
- **Roles:** Department/faculty admin
- **Source:** `src/app/institution/timetables/generate/page.tsx`
- **Layout:** H1 "Timetable generation". Body: "Generate a draft from the semester's offerings, rooms, availability and fixed entries. Hard constraints are never broken; an offering that cannot be placed is reported with its blocking constraints and holds the draft back from publishing."
- **Recent runs:** status, progress, result, link to generated draft.

#### `/institution/timetables/generate/[runId]` — Generation run
- **Title:** Generation run
- **Roles:** Department/faculty admin
- **Source:** `src/app/institution/timetables/generate/[runId]/page.tsx`
- **Layout:** H1 "Generation run #{id}". Progress, cancel, soft-score breakdown, unplaced offerings, blocking constraints, generated draft link.

### 12.6 Workload

#### `/institution/workloads` — Lecturer workload
- **Title:** Lecturer workload
- **Roles:** Department/faculty/institution admin
- **Source:** `src/app/institution/workloads/page.tsx`
- **Layout:** Body: "Contact hours are derived from the live published timetable: every weekly entry counts once for each teaching occurrence of its weekday, with holiday dates removed. Add non-teaching load, review the figures, then submit the department's workload for approval."
- **Filters:** Semester, Department (selectors + "Show").
- **Status badge:** Draft / Awaiting approval / Approved / Sent back. Locked while submitted or approved. Approved figures are fixed; a later timetable change does not rewrite them. Rejected submissions show the review note.
- **Stat grid (4):** Lecturers, Contact hours, Non-teaching, Total load. Plus summary: "{n} over limit · {m} approaching (90% or more)".
- **Table columns:** Lecturer (name, staff number), Contact, Non-teaching (editable input 0–400, step 0.5 + Save when unlocked; read-only when locked), Total, Limit, Utilisation (%), Status (band badge: Within limit / Approaching / Over limit).
- **Card "Review submission" (when submitted and reviewer):** textarea "Reason (required when sending back)" + "Approve workload" + "Send back" buttons.
- **Card "Limits":** institution default (from settings), faculty default override (faculty · name, save), lecturer override (select + hours + save), list of lecturer overrides with Remove. "The most specific limit applies: a lecturer's own limit, then their faculty's, then the institution default. Leave the value empty to remove an override."
- **Empty states:** "Add a semester and a department before recording workload." / "No active lecturers in this department." / "No published timetable for this semester, so contact hours are zero."

#### `/lecturer/workload` — My workload
- **Title:** My workload
- **Roles:** Lecturer
- **Source:** `src/app/lecturer/workload/page.tsx`
- **Layout:** Body: "Contact hours come from the semester's live published timetable. Non-teaching load is entered by your department and is fixed once the workload is approved." Filter: semester selector.
- **Card:** lecturer name + department · session · semester. Status badge (Draft / Awaiting approval / Approved / Sent back). Rejected note shown.
- **Stat grid (4):** Contact hours, Non-teaching hours, Total semester load, Weekly limit (each in hours, 1 decimal). Plus "{utilisation}% of the limit used" and "Above the limit by {n} h" when over.
- **Notes:** contact hours drawn from live version v{n}; if no published timetable, no contact hours counted. Empty/unlinked: "Your account is not linked to a lecturer record yet." Empty semester: "No semester is open yet."

### 12.7 Lecturer portal

#### `/lecturer` — Lecturer dashboard
- **Title:** Lecturer dashboard
- **Roles:** Lecturer
- **Source:** `src/app/lecturer/page.tsx`
- **Layout:** Context "{institution} · {session} · {semester}". H1 "Welcome, {first name}". Body: "Your published classes, notices and workload in one place."
- **Alert if not linked:** "Your account is not linked to a lecturer record yet. An administrator links the record before your classes appear."
- **Card "This week":** list of classes (offering, day/time, room). Empty: "Nothing scheduled for you in this semester's live version." Link "Open my timetable".
- **Card "Class notices":** NoticeList. Empty: "No notice posted for these classes yet."
- **Quick links (3):** My timetable, My workload, Academic calendar.

#### `/lecturer/timetable` — Personal timetable
- **Title:** My timetable
- **Roles:** Lecturer
- **Source:** `src/app/lecturer/timetable/page.tsx`
- **Layout:** Body: "Your published teaching for {session} · {semester}. Only the live version is shown; superseded versions stay in the institution's history." Link "View my workload". Filter: semester selector. Empty: "No semester is open yet." Unlinked alert: "Your account is not linked to a lecturer record yet. An administrator links the record before a personal timetable can appear."
- **Card "Class notices":** "Tell students whether one dated lecture holds or is cancelled. This never changes the published timetable version." NoticeList (empty "No notice posted for these classes yet."). Post-notice form: Class (select entry), Date, Notice (holds/cancelled), Message (optional, max 500). Button "Post notice".
- **Card "Week":** TimetableGrid of published entries (label offering, detail room · group). Empty: "Nothing scheduled for you in this semester's live version." Click an entry to request a change.
- **Card "Entries":** list of entries (offering, weekday + slot · room) with "Request change" link. Empty: "No entries to show."
- **Card "Request a change" (when entry selected):** ChangeRequestForm (day, start, end, room select, locked if a pending request exists).
- **Messages:** "Change request submitted. An administrator will review it." / "Lecture notice saved. Students see it on their dashboard immediately."

### 12.8 Student portal

#### `/student` — Student dashboard
- **Title:** Student dashboard
- **Roles:** Student
- **Source:** `src/app/student/page.tsx`
- **Layout:** Context "{institution}". H1 "Welcome, {first name}". Body: "Lecture notices from your lecturers show here as soon as they are posted."
- **Card "Lecture notices":** NoticeList. Empty: "No lecturer has posted a notice for your classes yet."
- **Card "Your timetable":** semester label + "Open my timetable" link.

#### `/student/timetable` — Personal timetable
- **Title:** My timetable
- **Roles:** Student
- **Source:** `src/app/student/timetable/page.tsx`
- **Layout:** Body: "Your published classes for {session} · {semester}, taken from the cohort groups your student record belongs to." Filter: semester selector. Empty: "No semester is open yet."
- **Card "Lecture notices" (if any):** "Posted by your lecturers. A cancellation does not change the published timetable." NoticeList (empty "No notices yet.").
- **Card "Week":** TimetableGrid of published classes (label offering, detail room · lecturer). Empty: "No classes are published for your groups in this semester."
- **Card "Classes" (if entries):** list of classes (offering, weekday + slot · room · lecturer). "Print this list or note the rooms."

#### `/student/profile` — Profile
- **Title:** Profile
- **Roles:** Student
- **Source:** `src/app/student/profile/page.tsx`
- **Layout:** H1 "Your profile". Context: institution name.
- **Card "Student record":** "Your record is linked to your account." / "No student record is linked yet. Contact your institution." Fields: Matric number, Name, Level, Programme (Assigned / Not assigned yet).
- **Card "Request your programme" (if student exists and no programme):** "Your programme is not on the list yet. Enter its title or code and an admin will review it. Once approved it will appear for everyone." Form: input (placeholder "e.g. Computer Science or BSC-CS") + "Send request".
- **Card "Your programme requests" (if any):** list of requests (title, status).
- **Messages:** "Programme request sent. An admin will review it."

### 12.9 Shared

#### `/shared/calendar` — Academic calendar
- **Title:** Academic calendar
- **Roles:** All active members
- **Source:** `src/app/shared/calendar/page.tsx`
- **Layout:** H1 "Academic calendar". Body: "Session dates, holidays, deadlines and examination weeks for {institution}. Times in your feed follow {timezone}."
- **Revoked message:** "Feed link revoked. Any calendar app using it stops updating."
- **Semester selector:** show teaching weeks count + teaching window.
- **FeedPanel:** personal ICS feed link (create/revoke).
- **Card "Dates":** list of events (holiday/registration/teaching/examination/deadline/event) with date range + scope. Empty: "No calendar events for this semester."
- **Card "Teaching weeks":** derived list Week {n} with date range + holiday badge. Empty: "No teaching window for this semester."

#### `/feeds/[token]` — Personal ICS feed
- **Title:** (none; machine endpoint)
- **Roles:** Calendar app (token credential)
- **Layout:** Returns ICS file. No UI.
---

### 12.10 Planned routes (not yet implemented)

These routes are in `SCREEN_INVENTORY.md` but have no source file yet. They are listed here so the design handoff covers the whole product. Detail is taken from the inventory and the PRD only.

#### `/verify-email` — Email verification
- **Status:** Planned (hosted by Supabase confirmation).
- **Roles:** Public (token).
- **Notes:** Supabase-hosted confirmation screen; Orvia does not own the layout.

#### `/platform/plans` — Plans and subscriptions
- **Status:** Planned (Phase 16).
- **Roles:** Platform admin.
- **Notes:** Plans, subscriptions and billing for institutions. No field-level detail yet.

#### `/platform/audit` — Audit search
- **Status:** Planned (Phase 18).
- **Roles:** Platform admin, support.
- **Notes:** Search across audit events. No field-level detail yet.

#### `/faculty` — Faculty dashboard
- **Status:** Planned (Phase 15).
- **Roles:** Faculty admin.
- **Notes:** Faculty-level overview. No field-level detail yet.

#### `/department` — Department dashboard
- **Status:** Planned (Phase 15).
- **Roles:** Department admin.
- **Notes:** Department-level overview. No field-level detail yet.

#### `/student/attendance` — Own attendance
- **Status:** Planned (Phase 12).
- **Roles:** Student.
- **Notes:** Student's own attendance history. No field-level detail yet.

#### `/student/study` — AI study material and documents
- **Status:** Planned (Phases 13–14).
- **Roles:** Student.
- **Notes:** AI study assistant over authorised course material. No field-level detail yet.

#### `/shared/analytics` — Analytics and reports
- **Status:** Planned (Phase 15).
- **Roles:** Admin roles.
- **Notes:** Analytics and reports. No field-level detail yet.

#### `/shared/notifications` — Notification centre
- **Status:** Planned (Phase 11).
- **Roles:** All.
- **Notes:** Notification centre. No field-level detail yet.


### 12.11 Visual media, illustration and motion

This section adds the imagery, backgrounds, illustrations and animations that make Orvia feel modern and advanced. It applies to every page; per-area notes are in 12.11.5.

#### 12.11.1 Image strategy
- Purpose: images support the message. They never carry text that the page does not also state in HTML.
- Formats: WebP primary, JPEG fallback, SVG for logos and icons. PNG only for screenshots with transparency.
- Sizes: hero images 1600x900 (desktop), 800x900 (mobile); card thumbnails 480x320; avatars 96x96 and 40x40; empty-state illustrations 320x240.
- Sources: institution-provided campus photos (with consent), licensed stock, or generated illustrations. Never use copyrighted images without a licence.
- Alt text: every image has a short, descriptive alt. Decorative images use alt="".
- Delivery: Next.js Image component with lazy loading, responsive sizes, and blur placeholder. Store assets under /public/images/{area}/.
- Naming: {area}-{subject}-{variant}.webp, for example landing-hero-campus.webp, empty-no-classes.webp.

#### 12.11.2 Backgrounds
- Global: a subtle navy mesh gradient behind the authenticated shell: radial-gradient(ellipse at top left, #1B2B4D 0%, #101B35 60%). Applied to the shell background only; content cards stay Cloud White or dark card.
- Landing hero: full-width navy gradient with a faint grid pattern (1 px lines at 4% opacity) and a soft blue glow behind the sample dashboard card.
- Auth pages: centred card on a light Cloud White background with a small navy gradient accent in the top-left corner.
- Section dividers: a 1 px line in #E5EAF2 between major sections; no heavy borders.
- Cards: glass effect on hover only — backdrop-blur plus a 1 px border that shifts from #E5EAF2 to #356DFF at 40% opacity. No glass on mobile to protect performance.
- Dark mode (future): invert the gradient to #0B1220 base with #1B2B4D accents. Not in v1.

#### 12.11.3 Illustrations
- Style: flat, geometric, two-tone (Midnight Navy + Electric Blue) with a single Teal accent. Line weight 2 px. No gradients inside illustrations.
- Empty states (required): each empty state has a small illustration (320x240) above the message. Examples: no classes scheduled, no bookings yet, no students yet, no calendar events, no draft entries.
- Onboarding: a 3-step illustration set for the sign-up flow (email, review, access).
- Errors and access: dedicated illustrations for 404, 403/no-access, expired link, suspended account. Friendly, not alarming.
- Success: a single check-mark illustration for confirmation screens (email confirmed, invitation accepted, request submitted).
- Placement: illustrations sit above the empty-state text, centred, max width 240 px on mobile and 320 px on desktop.

#### 12.11.4 Motion and animation
- Principle: motion confirms actions and guides attention. It never blocks the user and never loops forever on a content screen.
- Durations: micro-interactions 150 ms; hover and focus 120 ms; panel open/close 200 ms; page transitions 250 ms; skeleton shimmer 1.5 s loop.
- Easing: cubic-bezier(0.2, 0.8, 0.2, 1) for entrances; cubic-bezier(0.4, 0, 0.2, 1) for exits; ease-out for hover.
- Reduced motion: respect prefers-reduced-motion. When set, disable all non-essential motion; keep focus rings and state changes instant.
- Micro-interactions:
  - Buttons: scale to 0.98 on press; background shifts 80 ms on hover.
  - Cards: lift 2 px and shadow grows on hover (desktop only).
  - Form fields: border colour transitions to Electric Blue on focus; error shake (2 px, 150 ms) on invalid submit.
  - Badges and status chips: colour fade 120 ms on state change.
  - Toasts and alerts: slide in from top-right, 200 ms; auto-dismiss after 4 s with a progress bar.
- Page transitions: fade + 8 px upward slide, 250 ms, on route change. Disabled on mobile to protect performance and battery.
- Loading states: skeleton placeholders with a shimmer. Never show a spinner for whole-page loads; use skeletons for cards and tables.
- Timetable grid: drag-and-drop entry moves with a 100 ms follow and a drop shadow; on drop, a 200 ms settle animation. Conflict highlight pulses once (400 ms) in amber or red.
- Data updates: when a table row changes (status, approval), the changed cell fades to its new colour over 300 ms.
- Accessibility: all motion is decorative. Focus order and screen-reader output do not depend on animation. Provide aria-live regions for status changes.

#### 12.11.5 Per-area application
| Area | Images | Illustrations | Backgrounds | Motion |
| --- | --- | --- | --- | --- |
| Landing (/) | Hero campus photo (right column), sample dashboard card | Capability icons (SVG) | Navy gradient + grid + glow | Hero fade-in, card hover lift, capability card stagger (80 ms each) |
| Auth pages | None | Onboarding 3-step set, success check | Cloud White + navy accent | Card entrance fade, form focus transitions |
| Platform admin | None | Empty-state illustrations | Shell navy mesh | Table row updates, toast on provision |
| Institution dashboard | None | Empty-state illustrations | Shell navy mesh | Stat card count-up (400 ms), chart draw-in |
| Academics | None | Empty-state illustrations (no courses, no students) | Shell navy mesh | Table pagination fade, form error shake |
| Facilities | None | Empty-state illustrations (no rooms, no bookings) | Shell navy mesh | Booking conflict pulse, utilisation bar grow |
| Timetables | None | Empty-state illustrations (no entries, no drafts) | Shell navy mesh | Drag-and-drop follow, conflict pulse, week slide |
| Workload | None | Empty-state illustrations (no lecturers) | Shell navy mesh | Utilisation bar grow, row colour fade on approval |
| Lecturer portal | Optional avatar | Empty-state illustrations (no classes) | Shell navy mesh | Notice post toast, timetable fade |
| Student portal | Optional avatar | Empty-state illustrations (no classes) | Shell navy mesh | Notice list slide-in, timetable fade |
| Shared calendar | None | Empty-state illustrations (no events) | Shell navy mesh | Week grid fade, feed link copy feedback |
| Error/no-access | None | 404, 403, expired link, suspended illustrations | Cloud White | None (static) |

#### 12.11.6 Asset delivery checklist
- Every image has an alt text (or alt="" if decorative).
- Every motion respects prefers-reduced-motion.
- No animation runs on mobile route transitions.
- No image is larger than 200 KB after compression.
- Illustrations are SVG and inherit currentColor where possible.
- Empty-state illustrations are reused across areas; do not create duplicates.

### 12.12 Visual references (reference screenshots)

These three reference screenshots are the visual source of truth for the public and authentication screens. They are stored in `docs/reference/` and embedded here so a designer can build from them without leaving the document. Images supplement the copy above; they do not replace any requirement.

#### Homepage reference

![Homepage reference — Orvia landing page](../reference/file_0000000005c891f4937b02cd40ca1884.png)

- Route: `/` (public landing). File: `src/app/(public)/page.tsx`.
- Layout: sticky navy header, two-column hero (copy + sample dashboard card on a light blue abstract background), four capability cards, "How it works" with numbered steps and connecting lines, "Trust and governance" with a campus building illustration, dark navy footer.
- See section 12.1 (`/`) for exact copy and components.

#### Sign-in reference

![Sign-in reference — Orvia sign in](../reference/file_000000003d3491f4a73536eeea1832c8.png)

- Route: `/sign-in`. Files: `src/app/(auth)/sign-in/page.tsx`, `sign-in-form.tsx`.
- Layout: light blue gradient background with abstract wave shapes and a campus building illustration at the bottom; centred white card with logo, "Sign in to Orvia", three input fields (institution identifier, email/student ID, password with "Forgot password?"), blue "Sign in" button, "Help" divider, "New to Orvia? Create an account", and an info box below the card.
- See section 12.1 (`/sign-in`) for exact copy.

#### Sign-up reference

![Sign-up reference — Orvia create an account](../reference/file_0000000077e491f4a300c66009478f81.png)

- Route: `/sign-up`. File: `src/app/(auth)/sign-up/page.tsx`.
- Layout: light blue gradient background with a campus building illustration at the bottom and a dark navy footer; top-left logo, top-right "Back to Sign In" pill; centred headings; white card "Select Your Institution" with institution items (logo, name, location, motto, "Continue" button), an "OR" divider, and an info banner; "Already have an account? Sign in." below.
- See section 12.1 (`/sign-up`) for exact copy.

## 13. Build order and design handoff

### 13.1 Recommended build order (from blueprint)

| Phase | Scope | Exit criteria |
| --- | --- | --- |
| 1. Foundation | Brand system, responsive shell, institution model, authentication, role permissions | Users can securely enter the correct workspace |
| 2. Academic core | Student/lecturer dashboards, courses, timetable publishing and notifications | A real institution can publish and consume a timetable |
| 3. Learning | Course resources, AI learning assistant, student feedback and usage controls | Students can access authorised learning support safely |
| 4. Attendance | Session attendance, lecturer workflow, student history and correction process | Attendance is traceable and auditable |
| 5. Expansion | Tutor marketplace, advanced analytics, integrations and mobile enhancements | New modules have validated demand and clear ownership |

### 13.2 Design handoff checklist

For each screen, the design team should deliver:
- Desktop and mobile layout
- Component states
- Interaction notes
- Field validation
- Permissions
- Empty / loading / error / success states
- Accessibility annotations
- Linked prototype route

### 13.3 Suggested component library

Buttons (primary/secondary/tertiary/destructive) · inputs and selects · tabs · badges · cards · data tables · timetable event tile · course card · notification item · modal/drawer · breadcrumbs · pagination · charts · upload control · profile/avatar · toast and alert.

### 13.4 Final design direction

Orvia — One connected academic space. Use Midnight Navy as the anchor, Electric Blue for the main action, Cloud White for breathing room and Teal for positive feedback. Keep the experience simple enough for everyday student use and structured enough for institutional administration.

This document is a product-design blueprint and visual wireframe guide. It is not a final high-fidelity Figma file, a validated security architecture or a claim that integrations are already implemented.

---

## 14. Revision history

| Version | Date | Author | Change |
| --- | --- | --- | --- |
| 1.0 | 2026-12-26 | Design | Initial complete UI/UX specification compiled from Orvia blueprint, design system, screen inventory, PRD, SRS and implemented routes |
| 1.1 | 2026-12-26 | Design | Filled field-level detail for all implemented routes; added scope/status note and planned-routes appendix |
| 1.2 | 2026-12-26 | Design | Added section 12.11 visual media, illustration and motion guidance |
| 1.3 | 2026-12-26 | Design | Added section 12.12 visual references: embedded the three reference screenshots (homepage, sign-in, sign-up) |
| 1.4 | 2026-12-26 | Design | Added /get-started choice route; removed unused institution identifier field from sign-in form |
| 1.5 | 2026-12-26 | Design | Removed unused .orvia-hero-bg CSS class; added section 11.8 subdomain routing rules |
