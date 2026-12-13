# Review, feat/admin-daily-ops (round 2), 2026-12-13

**Reviewed by**: Claude Opus 5.5 (author on a different model)
**Scope**: 215 files (139 tracked + 76 untracked), branch vs `main` (merge base `53b8b8d2`), including uncommitted work. Focus: feature 73 / spec 0072 admin desk (~25 files) plus the server routes it calls. Brand assets, web PWA screens, trainers and staging scripts skipped. Admin password login (spec 0064) not reviewed here.
**Verdict**: Blocked

## Summary

This round re-checks the previous review (`2026-12-13-feat-admin-daily-ops.md`, Blocked), and every prior blocker and major is fixed in the current code:

- The admin suite is green (17/17).
- `MemberPicker` pages through all active members.
- `CheckinPanel` takes `userId` from the participant DTO, caches contacts and guards refreshes with a generation counter.
- Organizers can run check-in, with organizer management hidden from them.
- The `onlyUserIds` consumer branch now has a test.

One new uncommitted change creates a blocker: `POST /v1/checkin/verify` now requires an admin-client session, which silently breaks the Mini App S17 door scanner for every organizer. There is also one new major: the desk shows raw waitlist tickets instead of the dense rank the spec requires. The rest are minor polish items.

## Prior findings, re-checked

| Prior finding                                                | Status                                                                                                                                                             |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 🔴 styles-parity suite red                                   | **Fixed**: `#fff`, `1px solid` and the undefined `--admin-*` vars are gone; `@lcc/admin` vitest 17/17 green                                                        |
| 🟠 Active-member lookups read only 20 rows                   | **Fixed**: `listAllActiveMembers` pages at 50 (cap 40 pages); check-in uses the new `EventParticipant.userId`                                                      |
| 🟠 Check-in refetches the catalog on every click, with races | **Mostly fixed**: contact cache plus generation guard. One residual (Minor below)                                                                                  |
| 🟠 Organizer sessions can't use the desk                     | **Fixed for check-in**: participants-only failure, organizers gated by `canManageOrganizers`, venues load is soft, form hidden. Residual row actions (Minor below) |
| 🟠 Consumer `onlyUserIds` branch untested                    | **Fixed**: `announcement-outbox.consumer.test.ts` asserts a single dispatch, no `listActiveUserIds`, and `BROADCAST_DELIVERED`                                     |
| 🟡 CSV formula injection / BOM                               | Fixed, but the guard introduced a Telegram-column bug (Minor below)                                                                                                |
| 🟡 Invite write can lose the code                            | Fixed (`setIssued` first; write is try/catch)                                                                                                                      |
| 🟡 Invite map survives a session ending without sign-out     | Fixed (cleared on failed boot probe)                                                                                                                               |
| 🟡 Hard-coded RU strings                                     | Partly fixed: `ContentPage` samples remain                                                                                                                         |
| 🟡 BR shapes duplicated; empty field → 0                     | Not fixed                                                                                                                                                          |
| 🟡 Members hash reloads / Back                               | Fixed (`detailId` key; undefined focus → list)                                                                                                                     |
| 🟡 «Явка» doesn't update the hash                            | Fixed for open and close; Back doesn't close it (Minor below)                                                                                                      |
| 🟡 Shell renders any hash section                            | Partly fixed: clamped on `hashchange` only, not on first load                                                                                                      |
| 🟡 Audit date UTC/local mix                                  | Fixed                                                                                                                                                              |
| 🟡 Erasure actions on every row                              | Fixed                                                                                                                                                              |
| 🟡 Audit controller untested                                 | Not fixed                                                                                                                                                          |
| 🟡 Checkbox enabled for `offered`/`no_show`                  | Not fixed                                                                                                                                                          |

## Blockers

### 🔴 Door QR verify now rejects every Mini App session, `apps/server/src/modules/events/http/checkin-verify.controller.ts:14`

**Problem**: The uncommitted diff adds `@Can(AdminClientPolicy, "adminSession")` to `POST /v1/checkin/verify`. `adminSession` returns false unless `user.client === "admin"` (`access/application/admin-client.policy.ts:23-24`).

The only caller is the web S17 scanner (`apps/web/src/features/card/api.ts:38`, `CheckinScannerScreen.tsx`). It runs on the app host with the `__Host-lcc_app` cookie, so `client` is `miniapp` or `pwa`. `SessionAuthProvider` does not prefer the admin cookie on `/v1/checkin/*` from the app origin. Every scan by an organizer, or by an admin using the Mini App, therefore returns 403. The admin SPA never calls this endpoint, so nothing replaces it. No test covers the controller, so CI stays green.

**Why it matters**: Spec 0022 (AC-3), TZ (`tz.md:325`) and `apps/web/AGENTS.md` all define door check-in as "the organizer scans the QR on S17". AC-1 of spec 0072 assumes it keeps working alongside the manual desk. On the first pilot evening the fast door path is dead, and the queue falls back to typing membership numbers.

The change looks like an attempt to close the 2026-11-28 finding: a suspended organizer could still verify. If so, it is the wrong lever, because it restricts the client type rather than the organizer's membership status.

**Suggested fix**: Revert the `@Can(AdminClientPolicy, "adminSession")` line. To close the suspended-organizer gap, require an active membership for organizer-scoped `checkin.verify` in `MatrixPolicy` / `evaluatePolicy`, so the rule covers the manual desk too, and keep admin and superadmin as they are. Add a controller or e2e test that a `miniapp` session with an organizer role gets 200 and a suspended organizer gets 403.

## Major

### 🟠 Desk shows raw waitlist tickets, not the dense rank, `apps/server/src/modules/events/application/events.service.ts:592`

**Problem**: `listParticipants` returns `r.registration.waitlistPosition`, which is the raw FIFO ticket (`max + 1` at insert, `event.store.ts:682-706`). Tickets are never renumbered when someone ahead is promoted or cancels. Every member-facing path maps through `displayWaitlistPosition` / `denseWaitlistRank` (`:536-561`, `:1382`, spec 0048).

`CheckinPanel` sorts by the raw ticket (fine), but it renders the ticket in the "#" column (`CheckinPanel.tsx:389`) and in the CSV `waitlistPosition` column (`:66`).

**Why it matters**: Spec 0072's value-sourcing table says "Waitlist position | dense rank | waitlist API (0016)", and AC-1 promises "see waitlist positions". After a single promotion, a member's app says "you are #1 in line" while the desk shows "#3". Staff will give people wrong answers at the door, and the exported CSV records numbers that never matched what members saw.

**Suggested fix**: In `listParticipants`, compute the dense rank for `waitlisted` rows, using the same `denseWaitlistRank` peers the member paths use, and null it for other statuses. Add a service test with tickets `[2, 5, 6]` that expects `[1, 2, 3]`. A client-side `index + 1` over the sorted list would also work, but the server is the single source per AGENTS.md.

## Minor

### 🟡 CSV prefixes every Telegram handle with an apostrophe, `apps/admin/src/features/events/CheckinPanel.tsx:40`

**Problem**: The formula guard `/^[=+\-@]/` runs after the code builds `@${telegram}` (`:62-64`). Every non-empty Telegram cell is therefore exported as `'@username`. The guard also misses the other OWASP lead characters, tab and carriage return.
**Suggested fix**: Export the handle without the `@` (or put the `@` in the header), or apply the guard only to member-controlled free text (`displayName`). Add `\t` and `\r` to the guard. Extract `toCsv` and test it, see "Desk logic without tests".

### 🟡 Contact fill is discarded by any newer refresh, `apps/admin/src/features/events/CheckinPanel.tsx:122`

**Problem**: `fillMissingContacts` returns without saving when `gen !== refreshGen.current`. Any check-in made while the first catalog fan-out is still loading throws away every fetched contact. The next refresh then re-requests all of them, because `contactsRef` is still empty. During the door rush, with check-ins every few seconds and about 40 heavy catalog calls per fill, the Telegram column can stay "—" while the duplicate load keeps growing.
**Suggested fix**: Contacts are keyed by `memberId` and stable, so always merge `extra` into `contactsRef` and state. Keep the generation guard only for `participants`. Also skip `cancelled` and `offer_expired` rows when computing `missing`.

### 🟡 Role clamp runs only on `hashchange`, not on first load, `apps/admin/src/features/shell/AdminShell.tsx:90`

**Problem**: `useState(initial.section)` is unclamped. An organizer who opens `#/members`, or a non-superadmin admin who opens `#/audit/erasure`, still mounts that page, which then fills with 403s. When the `hashchange` handler does clamp to `dashboard`, it leaves the forbidden hash in the URL. Spec 0072 lists "organizer without audit rights cannot open erasure" as a critical scenario. The server still denies the data, so nothing leaks.
**Suggested fix**: Compute `navItems` before the initial state and clamp `initial.section` the same way. When clamping, `replaceState` to `#/dashboard`. Extract a pure `clampSection(section, roles)` and test it.

### 🟡 Browser Back from `#/events/:id` leaves the check-in panel open, `apps/admin/src/features/events/EventsPage.tsx:119-121`

**Problem**: The effect only sets `checkinEventId` when `focusEventId` is truthy. When the hash returns to `#/events`, the focus becomes `undefined` and the panel stays open. MembersPage already handles this case.
**Suggested fix**: Mirror MembersPage: `setCheckinEventId(focusEventId ?? null)`.

### 🟡 Organizers see admin-only event actions, `apps/admin/src/features/events/EventsPage.tsx:508-551`

**Problem**: With `canManage=false`, the create/edit form is hidden, but every row still shows Edit, Duplicate, Publish, Delete draft, Unpublish, Cancel, Announce and Complete. All of them are `adminSurface` routes (`admin-events.controller.ts:50-131`), so organizers get a generic error. Edit and Duplicate also call the admin-only `GET /v1/admin/events/:id`, then try to fill a form that isn't rendered.
**Suggested fix**: When `!canManage`, render only «Явка».

### 🟡 BR editor still submits 0 for an emptied number, and shapes are still duplicated, `apps/admin/src/features/audit/BusinessRuleEditor.tsx:234-241`

**Problem**: An emptied number input stores `""`, and `Number("") === 0` passes `Number.isFinite`. So clearing BR06 `idleMinutes` submits `0`, and the user sees only a generic error, or a zero value if the server schema allows it. `RULE_META` still hand-copies the server `business-rules.schema.ts` keys, while AC-5 says the shapes come from schemas in `packages/contracts`.
**Suggested fix**: Treat `""` as a field error. Move the BR value schemas, or a field-kind descriptor, to `@lcc/contracts`, derive `RULE_META` from them, and validate on the client with the same schema.

### 🟡 Preview sample strings hard-coded in React, `apps/admin/src/features/content/ContentPage.tsx:21-29`

**Problem**: `SAMPLE_PLACEHOLDERS` holds Russian UI strings outside `@lcc/i18n`, which AGENTS.md says is the only place strings may live.
**Suggested fix**: Move them to `admin.contentSample.*` keys.

### 🟡 Dossier load has no cancellation, `apps/admin/src/features/members/MembersPage.tsx:103-122`

**Problem**: If staff open member A and then quickly member B (back to the list, then open, or two deep links), A's slower `getMember` or `getCatalogMember` can resolve last. The page then shows A under B's hash. Suspend, restore and terminate act on `detail.id`, which is the member shown on screen, not the one in the URL.
**Suggested fix**: Use a `cancelled` flag or a request counter in the effect, as `MemberPicker` does, and clear `detail` when `detailId` changes.

### 🟡 Check-in checkbox still enabled for `offered` / `no_show`, `apps/admin/src/features/events/CheckinPanel.tsx:331`

**Problem**: This is unchanged from round 1. The checkbox is disabled only when `attended`. If the server rejects check-in for those statuses, staff see only «action error».
**Suggested fix**: Enable it only for the statuses `EventsService.checkIn` accepts, and show the server code otherwise.

### 🟡 Audit controller behaviour still untested, `apps/server/src/modules/audit/http/audit.controller.ts:43-68`

**Problem**: This is a carry-over. Three AC-7 contract points have no test:

- `AUDIT_READ` is excluded when no action filter is set.
- A GET writes no audit row.
- An invalid `from`/`to` returns 422.

**Suggested fix**: Add a controller test with a mocked `db` select chain that asserts the `where` filters and the 422 codes.

### 🟡 Desk logic without tests, `apps/admin/src/features/events/CheckinPanel.tsx:44`, `apps/admin/src/features/members/api.ts:24`, `events.service.ts:579`

**Problem**: Several pieces of new logic have no test:

- `toCsv` / `csvCell` are private. A test would have caught the `'@` bug and pinned "no phone column".
- `listAllActiveMembers` paging: cursor follow, stop on `nextCursor: null`, error passthrough, 40-page cap.
- `listParticipants` has no service test at all, so the new `userId` field (which the AC-2 Telegram join depends on) is unasserted.

**Suggested fix**: Extract `toCsv` to a pure module with tests, add a paging test with a mocked `listMembers`, and add a `listParticipants` service test asserting `userId` (plus dense rank, see Major).

## Nits

- ⚪ `apps/admin/src/features/events/CheckinPanel.tsx:128-132`: organizer labels now come only from participants, so an organizer who isn't registered shows an 8-character UUID prefix. Fall back to the dossier or members data.
- ⚪ `apps/admin/src/features/events/CheckinPanel.tsx:188`: `busyId` is global, so clicking a second row while one is in flight is silently ignored (the controlled checkbox snaps back).
- ⚪ `apps/admin/src/features/events/CheckinPanel.tsx:252`: `URL.revokeObjectURL` right after `a.click()`; defer it with `setTimeout`.
- ⚪ `apps/admin/src/features/members/api.ts:27`: the 40-page cap truncates silently at 2000 members. `RatingPage` and its embedded `MemberPicker` also each page the full list on mount.
- ⚪ `apps/admin/src/lib/file-preview.ts:29-32`: if the effect is cleaned up while `fetch` is still pending, the object URL created afterwards is never revoked.
- ⚪ `apps/admin/src/features/auth/AdminGate.tsx:46,145`: the dynamic `import()` of `invite-links-storage` is unnecessary; a static import is simpler.
- ⚪ `apps/admin/src/features/audit/AuditSettingsPage.tsx:29-45`: `JOURNAL_ACTIONS` still lacks `AUDIT_READ`, so the "unless filtered" path is reachable only through the API.
- ⚪ `apps/server/src/modules/notifications/http/admin-broadcasts.controller.ts:26`: `/broadcasts/test` has no throttle or idempotency, so a double click sends twice. An actor without Telegram or push sees "sent" but receives nothing.
- ⚪ `apps/server/src/modules/files/http/files.controller.ts:27`: the comment says `/v1/profile/avatar`; the route is `/v1/me/avatar`.

## Strengths

- The server enforces the broadcast test recipient end to end. `sendTest` writes `onlyUserIds: [actorId]`, and the consumer short-circuits `listActiveUserIds` and finishes after one pass. Both halves now have tests.
- The `CheckinPanel` rework is sound: participants are the only fatal call, catalog lookups soft-fail per row, contacts are keyed by `memberId`, the generation guard stops stale participant overwrites, and the CSV carries a BOM and formula guard with no phone column.
- `parseLocationHashFromString` now requires a UUID focus id (tested). `invite-links-storage` is fully defensive. Audit date filters are symmetric local times, and erasure actions follow the status machine.

## Test coverage

Runs:

- `@lcc/admin` vitest: 4 files, 17/17 pass.
- `@lcc/admin` `tsc --noEmit`: clean.
- Server vitest for `notifications`, `profiles/domain` and `events/application`: 13 files, 81/81 pass.

Covered: the consumer `onlyUserIds` branch, the `sendTest` payload, the catalog Telegram mask and `canReadCatalogMember`, the hash parser (including non-UUID rejection), the invite-links map, and the audit and erasure labels.

Not covered:

- The `/v1/checkin/verify` policy (the blocker shipped without a failing test).
- `listParticipants` (`userId`, waitlist rank).
- CSV building.
- `listAllActiveMembers` paging.
- The audit controller filters and the absence of a write.
- Role clamping in the shell.
- `BusinessRuleEditor` coercion.
