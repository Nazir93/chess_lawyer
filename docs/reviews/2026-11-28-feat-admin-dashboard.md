# Review, feat/admin-dashboard (feature 24 / spec 0028), 2026-11-28

**Reviewed by**: claude-opus-5.5 (author on unknown)
**Scope**: ~22 files (dashboard service/controller/module, access policies + principal, auth admin-role, module helpers in applications/leads/events/tournaments/membership, admin UI dashboard + shell, contracts), uncommitted
**Verdict**: Blocked

## Summary

The change adds `GET /v1/admin/dashboard`, a facade in `admin` that aggregates counts and an action queue from existing modules, admits organizer-only users to the admin client, and adds a Dashboard page as the default admin section. The facade itself is clean: one `now`, `Promise.all`, all-or-nothing 503, admin precedence over organizer scoping, and BR18 read through `settings`. The headline problems are in the auth changes made to let organizers in: organizer grants now survive suspension/termination in `resolvePrincipal` (which reopens Mini App QR check-in for suspended members), organizers cannot log out of the admin client, and every link on the organizer dashboard lands on a 403-only section.

## Blockers

### 🔴 Organizer grants now survive suspension/termination, re-enabling check-in for suspended members, `apps/server/src/modules/access/domain/principal.ts:195-226`

**Problem**: `withStaffRoles` was widened to re-attach event-scoped `organizer` grants for every non-blocked base, including `restricted_visitor` (suspended/terminated member, rejected-in-cooldown) and `visitor`/`candidate`. Before this change, organizer roles attached only to active members (the docstring at lines 73-77 still says "Club roles (organizer) attach only for active members", which is now false). `principal.test.ts` was rewritten to assert the new behavior ("keeps staff and organizer roles" for a suspended membership).
**Why it matters**: `evaluatePolicy` grants `checkin.verify` and `tournaments.submitResults` from `isOrganizerOf` alone (`policies.ts:102-103`, `117-118`). `POST /v1/checkin/verify` (`events/http/checkin-verify.controller.ts:17-28`) has no `@Can` and relies only on `EventsService.assertCheckin` → `checkin.verify`. So a member suspended or terminated by an admin (feature 20) who still holds an organizer row can keep verifying door QR codes from the Mini App. The suspension flow cannot remove the grant itself (membership must not write `roles`). This contradicts spec 0028 AC-4 ("Mini App check-in stays unchanged") and the TZ 3.2/3.3 rule that suspended members lose club rights. The change applies to the whole system, not only the dashboard.
**Suggested fix**: Revert `withStaffRoles` to global admin/superadmin only. If organizer-only users should reach the admin client without an active membership (an open product question, so record it in the spec), make that decision in the admin login gate / `AdminDashboardPolicy` from raw grants plus explicit membership facts. Do not change the club-wide principal. At minimum, organizer grants must not attach when `membershipStatus` is `suspended`/`terminated`. Restore the original principal test and add one asserting that a suspended organizer is denied `checkin.verify`.

### 🔴 Organizer-only users cannot log out of the admin client, `apps/server/src/modules/auth/http/admin-auth.controller.ts:149-159`

**Problem**: Login (`admin-auth.service.ts:137`) and `GET /v1/admin/session` (`AdminClientPolicy.adminSession`) now admit organizers. `POST /v1/auth/admin/logout` is still gated by `AdminClientPolicy.adminSurface` (admin/superadmin only), so an organizer's logout gets 403. The client `adminLogout()` (`apps/admin/src/features/auth/api.ts:148-156`) ignores the response, so the UI looks signed out while the `__Host-lcc_admin` session row and cookie stay valid. The next reload restores the session through `/v1/admin/session`.
**Why it matters**: Logout does not end the session for a whole class of users of a privileged surface (ASVS V3 session termination). On a shared or club machine, the next person inherits the organizer's admin session until BR06 idle/absolute expiry.
**Suggested fix**: Gate logout on `adminSession` (or simply "authenticated admin-client session"). Logout must never require more privilege than login. Add an e2e/unit test that an organizer-only session gets 204 and the session is revoked. Audit the other auth endpoints the organizer now reaches (MFA reset, session listing) for the same mismatch.

## Major

### 🟠 Organizer dashboard links lead only to 403 sections; nav exposes admin-only sections, `apps/admin/src/features/shell/AdminShell.tsx:31-44, 57-75`; `apps/server/src/modules/tournaments/http/admin-tournaments.controller.ts:48-106`; `apps/server/src/modules/events/http/admin-events.controller.ts:33-189`

**Problem**: Organizer actions carry `hrefHint: results:{eventId}` and upcoming rows open `events:{id}`. The Results page uses `/v1/admin/tournaments/...` and the Events page uses `/v1/admin/events/...`, and both require `AdminClientPolicy.adminSurface` (plus `MatrixPolicy.eventsManage`). An organizer clicks a "tournament awaiting submit" item and gets a 403. The shell also shows every nav item (Applications, Leads, Members, Invites, Rating, …) to organizers regardless of `session.roles`.
**Why it matters**: AC-6 requires action links to open A08. For organizers, the only feature this change gives them does not work end to end, which goes against the tracer-bullet rule that each slice is real. The server stays safe, but the UX is broken and invites support churn.
**Suggested fix**: Either open the organizer-relevant read/submit endpoints with `tournaments.submitResults` (event-scoped, as the matrix already models) on an organizer-capable admin-client policy, or have the organizer dashboard not render links it cannot follow. Filter nav items by `session.roles` (UI convenience only; the server remains the gate). Record which option was chosen in spec 0028.

### 🟠 `lead_new` queue shows the 20 newest leads instead of the 20 oldest, `apps/server/src/modules/leads/application/leads.service.ts:283-296`

**Problem**: `listNewForDashboard` reuses `store.list({ status: "new", limit })`, which orders `desc(createdAt), desc(id)` (`lead.store.ts:71`). The service then re-sorts the page ascending (`admin-dashboard.service.ts:121`). With more than 20 new leads, the oldest (most overdue) ones never appear.
**Why it matters**: This breaks AC-2's sort rule ("tier2 = lead_new by createdAt asc then id asc", where each source returns its top 20). The leads that have waited longest are hidden from the queue that exists to surface them.
**Suggested fix**: Add a dedicated store query ordered `asc(createdAt), asc(id)` with `limit`, or an `order` option on `list`. Add a test with more than 20 rows, or at least a store-level test of the order.

### 🟠 503 path loses the real error and has no request id, `apps/server/src/modules/admin/application/admin-dashboard.service.ts:47-56`

**Problem**: `this.log.error({ err, userId }, "dashboard_unavailable")` passes an object as the message to Nest's `Logger`. With the default ConsoleLogger, an `Error` nested in a plain object serializes to `{}` (no message, no stack), and the string is taken as context. No request id is logged. AC-5 explicitly requires "log real error + request id".
**Why it matters**: The design deliberately turns any dependency failure into an opaque all-or-nothing 503. If the log does not capture the cause, nobody can tell which module failed in production, and AGENTS.md requires observability from the first feature.
**Suggested fix**: Log `err instanceof Error ? err.stack : String(err)` as the stack argument, and include the request id from the request context. Pass it from the controller if there is no CLS. Add a test asserting the logger receives the error.

### 🟠 Tests bless the auth regression, and the SQL helpers are untested, `apps/server/src/modules/access/domain/principal.test.ts:38-72`; `apps/server/src/modules/admin/application/admin-dashboard.service.test.ts`

**Problem**: The principal test was edited to expect organizer roles on a suspended membership, which turns the Blocker above into "expected" behavior. The dashboard service tests fully mock every helper, so the rules that carry the risk are never exercised: stale threshold (`submitted` only, `submittedAt < now − days`), `needs_info` exclusion (the test named "excludes needs_info…" only feeds a mock), cancelled-event exclusion, draft-due conditions, lead ordering, and the slice to 20 with `actionQueueSize` greater than `actions.length`. The policy tests do not cover `adminSession`, the logout gate, or a suspended organizer.
**Why it matters**: `TESTS = configured`. This is branching, security-relevant logic, and AGENTS.md requires test-first for rights. Each of the Blocker/Major bugs above would have been caught by one targeted test.
**Suggested fix**: Add live/store tests (an `applications.live.test.ts` pattern already exists) for `listStaleSubmitted`/`countStaleSubmitted`, `listDraftDueForDashboard`, `listSubmittedForDashboard` (cancelled), and lead order. Add a service test with 25 items to assert the slice and size. Add policy tests for a suspended organizer and for logout.

## Minor

### 🟡 The "admin or organizer" predicate is copied in five places, `access/application/admin-dashboard.policy.ts:12-22`, `access/application/admin-client.policy.ts:24-34`, `auth/domain/admin-role.ts:13-20`, `admin/application/admin-dashboard.service.ts:190-196`, `access/domain/principal.ts:203-210`

**Problem**: The same role filter is hand-written in each place, and `isGlobalAdmin` in the service duplicates `principalIsAdmin`.
**Why it matters**: AGENTS.md says "не копировать правила в два места". The logout mismatch above is exactly the kind of drift this causes.
**Suggested fix**: Export one pure predicate pair (`isGlobalAdmin`, `hasOrganizerGrant`) from `access/domain` and use it everywhere.

### 🟡 Tournaments store reads `events` (and other foreign tables) directly, `apps/server/src/modules/tournaments/infra/tournament.store.ts:336-393`

**Problem**: The new dashboard queries `innerJoin(events, …)` and filter on `events.status`/`events.startAt` inside the `tournaments` module. The store already imports `events`/`registrations`/`memberships`, so this continues an existing pattern, but the spec's value sourcing presents these as module-owned helpers.
**Why it matters**: This weakens the "foreign data only through the public API" boundary. A change to the events status model would silently affect tournaments queries.
**Suggested fix**: Accept and document it as a read-only join in spec 0001, or pass eligible event ids from `EventsService` into the tournaments helper. Not blocking given the precedent.

### 🟡 Stale application title falls back to the raw UUID, `apps/server/src/modules/applications/application/applications.service.ts:580`

**Problem**: When `fullName` is missing, the title becomes the application id. A03 shows `—` in that case.
**Why it matters**: AC-2 says the title should be "same display name as A03 list". A UUID in the UI is noise.
**Suggested fix**: Return an empty string and let the UI render an i18n placeholder.

### 🟡 Docstring and principal semantics now disagree, `apps/server/src/modules/access/domain/principal.ts:73-77`

**Problem**: The comment says organizer roles attach only for active members, while `withStaffRoles` now does the opposite.
**Why it matters**: The next reader will trust the comment. This is resolved by fixing the Blocker.
**Suggested fix**: Keep the code and the comment aligned after the fix.

### 🟡 Redundant unchecked cast of BR18, `apps/server/src/modules/admin/application/admin-dashboard.service.ts:60-62`

**Problem**: `getBusinessRule` already parses the value with `brValueSchemas`, but its return type is widened, so the service casts with `as { days: number }`.
**Why it matters**: The cast hides type drift if the BR18 schema changes.
**Suggested fix**: Type `getBusinessRule<C>` to return `z.infer<(typeof brValueSchemas)[C]>` and drop the cast. This also benefits BR15/BR17 callers.

## Nits

- ⚪ `apps/admin/src/features/dashboard/api.ts:30-33`: `Origin` is a forbidden request header, so the browser silently drops it. `Content-Type` on a GET with no body is meaningless.
- ⚪ `apps/admin/src/features/dashboard/DashboardPage.tsx:64`: the loading indicator is a literal `…` instead of an i18n key / `@lcc/ui` spinner.
- ⚪ `apps/admin/src/features/dashboard/DashboardPage.tsx:157-158`: the `default: return kind` branch is unreachable with the exhaustive enum. Use a `never` check like `policies.ts`.
- ⚪ `apps/admin/src/features/shell/AdminShell.tsx:107-110`: raw English role enum names are shown to Russian-speaking users.
- ⚪ Organizer UI never shows the top-level `actionQueueSize` (only `kpis.actionQueueSize`, which is null for organizers), so the field exists but is unused for that audience.

## Strengths

- The facade shape is right. One `now` flows through every helper, `Promise.all` fans out, each source returns `{ total, items }`, and the merge/sort/slice happens in one place. `actionQueueSize` correctly uses totals before the slice.
- Admin precedence is explicit and tested (`listOrganizerEventIds` is not called for admin+organizer). The organizer path never calls applications/leads/membership helpers.
- Empty organizer scope short-circuits in the stores (`eventIds.length === 0` → zero/empty) rather than emitting `IN ()`.
- BR18 is seeded idempotently through `migrate.ts` (`onConflictDoNothing`), validated by `brValueSchemas`, and has no code default, as AC-5 requires.
- `Cache-Control: no-store` is on the endpoint. The 503 body is a stable code with no internal leak. A dashboard failure does not sign the user out of the UI.

## Test coverage

There is a runner (Vitest). New tests cover the service orchestration with mocked helpers (KPI pass-through, tier ordering with id tie-break, organizer scoping, admin precedence, 503 on BR18/helper failure) and the happy paths of `AdminDashboardPolicy`. Not covered: every new SQL helper (stale threshold, `needs_info` exclusion, cancelled exclusion, draft-due window, lead ordering), slice-to-20 with total greater than 20, organizer with zero grants, `AdminClientPolicy.adminSession`, `principalCanAccessAdminClient`, logout for organizers, and any negative test that a suspended organizer is denied `checkin.verify`. The edited `principal.test.ts` now asserts the regressed behavior. There is no UI test for the AC-6 behaviors (default section, KPI hidden when `kpis === null`, 503 keeps the session).

## Overall assessment

The aggregation code is well structured and close to mergeable. The auth widening around it is not. Making organizers first-class admin-client users was done by changing the club-wide principal resolver, which leaks organizer powers to suspended/terminated members across the Mini App, and only half of the admin auth surface was updated, so organizers cannot log out. Fix the two Blockers by keeping `resolvePrincipal` unchanged and moving the organizer admission rule into the admin-client gates (login, session, logout), then fix the organizer dead-end links and the lead ordering, and add store-level tests for the queue rules.
