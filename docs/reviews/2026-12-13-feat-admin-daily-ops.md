# Review, feat/admin-daily-ops, 2026-12-13

**Reviewed by**: Claude Opus 5.5 (author on a different model)
**Scope**: 212 files (137 tracked + 75 untracked), branch vs `main` (merge base `53b8b8d2`). Focus: feature 73 / spec 0072 admin desk (~20 files); brand assets, web PWA and staging scripts skipped.
**Verdict**: Blocked

## Summary

The branch builds the pilot evening desk on the existing admin API. It adds `CheckinPanel` (Telegram column, CSV export, read-only waitlist), the composed member dossier with `#/members/:id`, one-time invite links cached in `sessionStorage` (cleared on revoke and logout), `MemberPicker`, typed BR forms, a rating leaderboard, broadcast test-to-self, and hash routing. On the server, `GET /v1/admin/audit` no longer writes `AUDIT_READ`. The server-side pieces are correct and narrow: `sendTest` forces `onlyUserIds` to the actor, and the catalog mask keeps the Telegram flag even for admins. The main problems are on the client. The admin test suite is red. Every "active members" lookup reads only the first 20 members. The check-in panel refetches the whole catalog on every click. Organizer sessions still can't open the desk at all.

## Blockers

### 🔴 Admin test suite fails (visual parity), `apps/admin/src/styles.css:583`

**Problem**: `pnpm --filter @lcc/admin test` fails 2 of 16 tests in `src/styles-parity.test.ts`:

- "avoids ad hoc hex": `#fff` appears at `styles.css:583`, `:1189` and `:1261`.
- "draws surfaces without outlines": `border: 1px solid` appears at `styles.css:1187` and `:1260` (`.venues-form`, `.member-picker-list`). This test was added in this branch.

The rules also use `--admin-border` and `--admin-surface`, which are defined nowhere (not in `styles.css`, not in `@lcc/ui/theme.css`). So the hard-coded fallbacks always win, and those two surfaces ignore the theme (dark mode included).
**Why it matters**: CI runs `pnpm test` on every push and PR, so the branch cannot merge green. It also breaks the spec 0058 visual-parity contract the test protects.
**Suggested fix**: Swap the ad hoc hex and 1px borders for `@lcc/ui` tokens (surface and elevation variables already used by `.admin-panel`), drop the undefined `--admin-*` variables, then rerun the admin suite.

## Major

### 🟠 "Active members" lookups read only the first page (20 rows), `apps/admin/src/features/members/MemberPicker.tsx:33`

**Problem**: `listMembers({ status: "active" })` sends no `limit` and follows no cursor. The server defaults to 20 rows (max 50) in `admin-members.controller.ts:60`. The same single-page map drives:

- `MemberPicker`: its search filters only those 20 rows, so members #21+ can't be picked as organizer, role holder or rating ledger filter.
- `CheckinPanel.tsx:98-116`: maps `memberId → userId` for the Telegram lookup and organizer labels, so any participant outside the first 20 always gets "—" for Telegram, even when their catalog flag allows it.
- `RatingPage.tsx:80`: ledger member labels.
- The role picker in `AuditSettingsPage.tsx:266`.

**Why it matters**: AC-2 and AC-5 quietly stop working once the club passes 20 active members, which a pilot club passes almost at once. Nothing on screen says data is missing.
**Suggested fix**: For check-in, don't resolve `userId` through the members list. Add `userId` to `EventParticipantSchema` (the server already has it), or embed the filtered `telegramUsername` on the participant DTO (spec 0072 Follow-up). For the picker, page through all active members or add a server-side `q` search. Either way, don't rely on the default page size.

### 🟠 Check-in refresh repeats the whole catalog fan-out on every click and can race, `apps/admin/src/features/events/CheckinPanel.tsx:95-139`

**Problem**: Each `refresh()` makes 3 list calls plus one `GET /v1/catalog/members/:userId` per participant. Each catalog call also loads rating, tournament history and games through `getCatalogExtras`. `refresh()` runs after every row check-in, form check-in and onsite registration (`:180`, `:195`, `:209`). Concurrent refreshes have no sequencing: `busyId` clears before `refresh` resolves. A slower, older refresh can therefore overwrite a newer one, so a row the organizer just marked shows as unchecked again.
**Why it matters**: On a 40-person evening, each checkbox costs about 43 heavy requests over venue Wi-Fi or mobile data. The table can flicker or show stale state while a queue waits at the door. The spec accepts per-row catalog calls for now, but not refetching them on every check-in.
**Suggested fix**: Load contacts once per panel open and cache them by `memberId`, fetching only participants not seen yet. After a check-in, refetch participants only (or patch the row from the response). Guard `refresh` with a request counter or `AbortController` so stale responses are dropped.

### 🟠 Organizer sessions can't use the check-in desk, `apps/admin/src/features/events/CheckinPanel.tsx:104`

**Problem**: Organizers get the `adminSession` cookie and see the Events nav, but:

- `EventsPage.load()` needs `GET /v1/admin/venues` (`adminSurface`), which returns 403 and fails the whole list.
- Even with a `#/events/:id` deep link, `CheckinPanel.refresh()` treats a failed `listOrganizers` (`adminSurface` + `eventsManage`) as fatal (`if (!p.ok || !o.ok) return`) and never renders the participants that `GET …/participants` (`adminSession`) did return.
- The new `listMembers` dependency is also admin-only.

The bug predates this branch, but the new panel keeps it.
**Why it matters**: The first user story of spec 0072 is "As an organizer at the evening desk…". AC-1 assumes staff, not only global admins, can check people in. Today an organizer sees an error screen.
**Suggested fix**: In `CheckinPanel`, fail only when participants fail. Treat organizers and members as optional and hide the organizers section for non-admins (pass `isGlobalAdmin` from the shell). In `EventsPage`, make the venues load soft for organizer sessions and hide create/edit. Add a `/check verify` scenario with an organizer-only account.

### 🟠 The consumer branch that limits a broadcast to `onlyUserIds` has no test, `apps/server/src/modules/notifications/application/announcement-outbox.consumer.ts:170-207`

**Problem**: The new test covers only the payload `BroadcastService.sendTest` writes. The consumer branch that actually limits delivery has no test in `announcement-outbox.consumer.test.ts`: if `onlyUserIds` is set, skip `listActiveUserIds` and finish after one pass.
**Why it matters**: This is the security-relevant half of AC-6. If a refactor breaks the condition at `:170` or `:207`, a "send test to me" turns into a club-wide broadcast, with nothing to catch it.
**Suggested fix**: Add a consumer test: a payload with `onlyUserIds: [actor]` dispatches exactly once, to the actor, never calls `membership.listActiveUserIds`, and writes `BROADCAST_DELIVERED`.

## Minor

### 🟡 Attendance CSV: formula injection and Excel encoding, `apps/admin/src/features/events/CheckinPanel.tsx:51`

**Problem**: Cells are only quote-escaped. A member-controlled `displayName` that starts with `=`, `+`, `-` or `@` runs as a formula in Excel or LibreOffice. The file also has no UTF-8 BOM, so Excel on Windows opens Cyrillic names as mojibake.
**Why it matters**: Spreadsheet formula injection is a known class of attack (OWASP), and an unreadable CSV defeats the export for a Russian-language desk.
**Suggested fix**: Prefix risky leading characters with `'`, and prepend `\uFEFF` to the blob.

### 🟡 One-time invite code can be lost if `sessionStorage` throws, `apps/admin/src/features/invites/InvitesPage.tsx:80-82`

**Problem**: `writeStoredInviteLink` (in `invite-links-storage.ts:21-31`) has no try/catch and runs before `setIssued(res.data)`. A quota or private-mode error therefore skips the panel that shows the plaintext the server will never return again. `LeadsPage.tsx:91` has the same pattern, after `setIssuedInvite`. Note that `clearInviteLinksStorage` is guarded while write and clear-one are not.
**Suggested fix**: Show the issued panel first, and make write and clear-one best-effort with try/catch, like `clearInviteLinksStorage`.

### 🟡 Invite secrets outlive the session unless the admin clicks "sign out", `apps/admin/src/features/auth/AdminGate.tsx:139-146`

**Problem**: The map is cleared only in `signOut()`. If the session ends another way (BR06 idle or absolute timeout, server revoke), the next login in the same tab, possibly by another admin, still sees the previous admin's copyable invite links.
**Suggested fix**: Also call `clearInviteLinksStorage()` whenever the gate lands in the `login` phase (failed boot session probe, 401).

### 🟡 Hard-coded Russian strings in React, `apps/admin/src/features/events/EventsPage.tsx:145`

**Problem**: These strings bypass `@lcc/i18n`, which AGENTS.md requires ("строки только в packages/i18n"):

- `"(копия)"` at `EventsPage.tsx:145` (duplicate title suffix)
- `"Удаление тестового черновика"` at `EventsPage.tsx:288`
- `"да"` / `"нет"` at `BusinessRuleEditor.tsx:180`
- the whole `SAMPLE_PLACEHOLDERS` map at `ContentPage.tsx:21-29`

**Suggested fix**: Move them to `admin.*` keys.

### 🟡 BR field shapes duplicated in the admin app, `apps/admin/src/features/audit/BusinessRuleEditor.tsx:12-163`

**Problem**: AC-5 says field shapes come from settings value schemas in `packages/contracts`. Instead, `RULE_META` hand-copies the keys of `apps/server/src/modules/settings/domain/business-rules.schema.ts`. The keys match today, but this is the "two places" duplication AGENTS.md forbids. Separately, clearing a number input submits `Number("") = 0`. The server rejects it, but the user sees only a generic "action failed".
**Suggested fix**: Move `brValueSchemas` (or a field-kind descriptor) to `@lcc/contracts` and derive the form from it. Validate with the schema on the client, and treat an empty string as a field error.

### 🟡 Members hash sync reloads the dossier several times and Back doesn't return to the list, `apps/admin/src/features/members/MembersPage.tsx:72-76`

**Problem**: `openDetail` sets the view, then `go("members", { focusId })` sets the focus. That runs the effect again with a new `{kind:"detail"}` object, and the `hashchange` event sets the focus a third time. Because `useEffect([view])` compares by object identity, `getMember` and `getCatalogMember` run two or three times per open. Also, browser Back from `#/members/:id` to `#/members` sets the focus to `undefined`, which the effect ignores, so the dossier stays open.
**Suggested fix**: Key the detail effect on `view.kind === "detail" ? view.id : null`. Treat an undefined focus on a `hashchange` into `members` as "go to list".

### 🟡 «Явка» doesn't update `#/events/:id`, `apps/admin/src/features/events/EventsPage.tsx:540`

**Problem**: The button calls `setCheckinEventId` only, and Close (`:553`) doesn't clear the hash. The value-sourcing table in spec 0072 says the «Явка» deep link is `#/events/:eventId`. A copied URL therefore doesn't reopen the panel, and after Close, opening the same hash again does nothing.
**Suggested fix**: Route open and close through the shell's `go("events", { focusId })`, as Members does.

### 🟡 The shell renders any section from the hash, regardless of role, `apps/admin/src/features/shell/AdminShell.tsx:90`

**Problem**: The nav is filtered by role, but `section` comes straight from the hash. An organizer can open `#/members` or `#/audit/erasure`, and a non-superadmin admin can open `#/audit`. They get pages full of 403 errors instead of a redirect. The server still denies the data, so nothing leaks. Separately, `focusId` isn't validated as a UUID, and a `..` segment is normalized by `fetch` (for example `/v1/admin/members/..` becomes `/v1/admin/`). That only produces a GET, so the risk is low.
**Suggested fix**: Clamp `section` to `navItems` (fall back to the dashboard). Accept `focusId` in `parseLocationHashFromString` only if it matches a UUID, and add tests for both.

### 🟡 Audit date filter mixes UTC and local time, `apps/admin/src/features/audit/AuditSettingsPage.tsx:90-91`

**Problem**: `new Date("YYYY-MM-DD")` parses as UTC midnight (03:00 MSK), while `to` uses local `T23:59:59`. Entries between 00:00 and 03:00 MSK on the "from" day are dropped.
**Suggested fix**: Use `new Date(\`${filterFrom}T00:00:00\`)`, which is local, symmetric with `to`.

### 🟡 Erasure tab offers every action on every row, `apps/admin/src/features/audit/AuditSettingsPage.tsx:367-412`

**Problem**: "Start", "Done" and "Reject" render even for `done` or `rejected` requests. AC-7 says "existing patch actions" with allowed transitions. The server rejects invalid ones, but the user gets a generic error.
**Suggested fix**: Render buttons from the current status (pending: start or reject; in progress: done or reject; terminal: none).

### 🟡 Audit controller changes have no test, `apps/server/src/modules/audit/http/audit.controller.ts:43-68`

**Problem**: Several new behaviours are untested:

- `ne(action, AUDIT_READ)` applies only when no action filter is set.
- The `AUDIT_READ` write was removed.
- The new `from`/`to` parsing returns 422.

All three are AC-7 contract points.
**Suggested fix**: Add a controller or service test: the default list excludes `AUDIT_READ`; `action=AUDIT_READ` returns it; a GET writes no audit row; invalid `from` returns 422.

### 🟡 Check-in checkbox enabled for `offered` / `no_show` rows, `apps/admin/src/features/events/CheckinPanel.tsx:150-156`

**Problem**: The main list includes `offered` and `no_show`, and the checkbox is enabled for every status except `attended`. If the server rejects check-in from those states (likely for `no_show` after `complete`), staff see only the generic «action error».
**Suggested fix**: Enable the checkbox only for statuses the server accepts (confirm against events 0017), or explain the rejection.

## Nits

- ⚪ `apps/admin/src/features/invites/InvitesPage.tsx:99-100`: `setStoredLinks(readStoredInviteLinks())` is called twice.
- ⚪ `apps/admin/src/features/events/CheckinPanel.tsx:233`: `URL.revokeObjectURL` right after `a.click()` can cancel the download in some browsers; defer it with `setTimeout`.
- ⚪ `apps/admin/src/features/events/CheckinPanel.tsx:141-143`: the refresh effect has no cancellation, so closing the panel mid-load sets state on an unmounted component.
- ⚪ `apps/admin/src/features/audit/AuditSettingsPage.tsx:29-45`: `JOURNAL_ACTIONS` lacks `AUDIT_READ`, so the "unless filtered" path in AC-7 is reachable only through the API.
- ⚪ `apps/server/src/modules/notifications/http/admin-broadcasts.controller.ts:26`: `/broadcasts/test` has no throttle. Also, it honours the actor's notification preferences, so an admin who opted out sees "sent" but receives nothing; consider a channel override for tests.
- ⚪ `apps/admin/src/features/invites/invite-links-storage.ts:15`: parsed JSON is cast without a shape check; a minimal guard would make the corrupt-map test cover partial objects too.

## Strengths

- Broadcast test recipients are enforced on the server: `sendTest` ignores the client body's audience, writes `onlyUserIds: [actorId]` with its own idempotency key and an audit row in the same transaction, and has a test.
- `maskCatalogFields` keeps the Telegram flag for admins (only profession is unmasked). `canReadCatalogMember` is a small pure function with tests for the owner, admin and hidden-member cases, so the AC-2 contract lives in the domain, not in React.
- `parseLocationHashFromString` and `invite-links-storage` are pure, isolated and tested, and `AUDIT_READ` is both no longer written and excluded by default. Together these match AC-4 and AC-7 cleanly.
- The catalog soft-fail in `CheckinPanel` lets check-in work without Telegram, and the desk never touches phone fields (AC-2).

## Test coverage

Runs: admin vitest **fails** (2/16, `styles-parity`, see Blocker). The targeted server tests pass (`catalog-visibility` 8/8, `broadcast.service` 6/6), as does `@lcc/i18n` (22/22). Admin `tsc --noEmit` is clean.

Covered: the invite-links storage map (write, clear one, clear all, corrupt JSON), the hash parser (members, audit erasure, events, fallback), erasure and action labels, the catalog Telegram mask for admins, and the `sendTest` payload.

Not covered:

- The consumer's `onlyUserIds` delivery branch (Major).
- Audit controller behaviour: `AUDIT_READ` exclusion and no write, `from`/`to` validation.
- CSV building (`toCsv` isn't exported, so its column set, absence of phone and escaping can't be tested; extract it as a pure function).
- `BusinessRuleEditor` value coercion.
- Role clamping in the shell.
- Organizer-only desk behaviour.

The audit-labels "CHECKIN" test only asserts "not the raw code"; asserting the actual RU string would catch a mis-keyed label.
