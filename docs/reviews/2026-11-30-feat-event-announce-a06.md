# Review, feat/event-announce-a06, 2026-11-30

**Reviewed by**: claude-sonnet (author on Composer)
**Scope**: 21 files (staged; feature 39 / spec 0037), uncommitted vs `main`
**Verdict**: Changes requested → majors fixed on same branch (confirm + in-flight guard + list notice; consumer status re-check; announce replay test)

**Verdict (original)**: Changes requested

## Summary

Adds `POST /v1/admin/events/:id/announce` (Idempotency-Key, `eventsManage`, outbox `event.announce` + audit `EVENT_ANNOUNCE` in one transaction), a chunked club-wide consumer in `notifications` that mirrors the existing announcement consumer, `wired:true` for the template, push eligibility, and an A06 button. Module boundaries and layering are respected and the server side is mostly a faithful reuse of the 0029 pattern. The headline problems are on the admin side and in the consumer: the success message is not visible in the normal flow, there is no confirmation or double-click guard on an irreversible club-wide blast (and the client mints a fresh idempotency key per click), the consumer does not re-check event state before sending, and the consumer plus the idempotency replay path (spec AC-2/AC-3 scenarios) have no tests.

## Major

### 🟠 Announce success feedback is invisible; double-click sends the blast twice, `apps/admin/src/features/events/EventsPage.tsx:124-131`

**Problem**: `onAnnounce` reports success via `setCheckinMsg(...)`, but `checkinMsg` is rendered only inside the check-in `<section>` (line ~398), which exists only when `checkinEventId` is set. From the events list, clicking "Разослать анонс" shows nothing. In addition, `crypto.randomUUID()` is generated per click, there is no in-flight/disabled state and no `window.confirm`, so a second click (the natural reaction to no feedback) creates a second outbox row. Per-user dispatch idempotency is keyed on the outbox id, so every active member receives the announcement twice.
**Why it matters**: This is an irreversible, club-wide send to every active member (bot + in-app + push). The server idempotency requirement (AC-2) is defeated by the client generating a new key for each click; the spec's "cooldown" follow-up does not cover plain double-submit.
**Suggested fix**: Show the result in a dedicated message slot visible in the list view (not the check-in panel). Add a confirm step stating the audience (all active members), disable the button while the request is in flight, and hold one idempotency key per announce attempt (retry reuses it; a new one only after the admin confirms a deliberate re-send).

### 🟠 Consumer does not re-validate the event before/while fanning out, `apps/server/src/modules/notifications/application/event-outbox.consumer.ts:78-150`

**Problem**: `processAnnounce` renders from the frozen payload and never checks that the event is still `published`/`registration_closed`. The sibling announcement consumer does this (`content.isPublished`) at the start of every chunk. Blasting runs 25 users per poller tick, so a large club takes many ticks; an event cancelled or completed in that window (or before the first tick) keeps being announced as an open event, and the `Запись:` call to action contradicts the `event.cancelled` notification sent to registrants.
**Why it matters**: Wrong/contradictory messages to the whole club; no way for an admin to stop a mistaken blast other than cancelling the event, which does not stop it.
**Suggested fix**: At the start of each chunk, read event status through the public `EventsService` API (consumer already injects it) and mark the outbox row published without sending when the event is no longer announceable or is missing. Optionally also provide a way to abort an in-flight announce.

### 🟠 No tests for the consumer fan-out or for idempotent replay (AC-2/AC-3), `apps/server/src/modules/notifications/application/event-outbox.consumer.ts`, `apps/server/src/modules/events/infra/event.store.ts:1100-1158`

**Problem**: Added tests cover only `EventsService.announce` against a fully mocked store (`claimEventAnnounce` is a `vi.fn`), plus a flipped `wired` assertion. There is no test for `processAnnounce` (chunk size, cursor advance via `jsonb_set`, completion when `< CHUNK`, empty cursor, missing `eventId`, per-user idempotency keys, channel override) although `announcement-outbox.consumer.test.ts` already provides a template for exactly this. The spec's critical scenario "Replay same Idempotency-Key → no second outbox" is not exercised anywhere (the replay branch of `claimEventAnnounce` is unreachable from the mocked tests), nor is the controller 400 on a missing header, nor `ALWAYS_PUSH_EXACT` for `event.announce` or `inboxCopy("event.announce")`.
**Why it matters**: Cursor/chunk and idempotency logic is branching, side-effecting, and affects the whole membership; this is precisely where regressions silently double-send or drop recipients. Per spec and AGENTS.md, write/idempotency paths are test-first areas.
**Suggested fix**: Add a consumer unit test modelled on the announcement consumer test (two chunks, final chunk, empty, no `eventId`, status guard once added), a store-level/integration test for claim + replay (second call returns `created:false`, one outbox row, one audit row), and small domain tests for push eligibility and inbox copy.

## Minor

### 🟡 Idempotency key is not bound to the event, `apps/server/src/modules/events/infra/event.store.ts:1114-1156`

**Problem**: Uniqueness is `(userId, "event_announce", key)`; `eventId` is only stored in the response. Reusing a key for a different event returns `created:false` with the first event's outbox, while the API responds 200 with the second event's detail. The second event is silently never announced, and no audit row is written.
**Why it matters**: Silent no-op reported as success. Low likelihood with random keys but it is a contract hole.
**Suggested fix**: Include `eventId` in the stored operation (e.g. `event_announce:<id>`) or compare the stored `eventId` on replay and return 409/422 on mismatch.

### 🟡 `registerUrl` is the app root, not an event deep link (AC-4), `apps/server/src/modules/events/application/events.service.ts:~336`, test `events.service.test.ts` (`registerUrl: "http://127.0.0.1:5173/"`)

**Problem**: AC-4 / Value sourcing call for `APP_ORIGIN` + deep path to the event; the implementation uses `${appOrigin}/`, and the test asserts that value, so the deviation is locked in. The Telegram button also opens `appOrigin`, so the text "Запись: <url>" lands on the home screen.
**Why it matters**: Spec divergence in a user-facing call to action. Note that the web app appears to have no path-based event route yet, so this may need an explicit decision.
**Suggested fix**: Either implement the deep link convention (and test it), or record the root URL as an explicit Assumed deviation in spec 0037 and drop "deep path" from AC-4.

### 🟡 `startAt` is sent as a raw UTC ISO string, `apps/server/src/modules/events/application/events.service.ts:~327`

**Problem**: `startAt: row.startAt.toISOString()` is interpolated straight into the member-facing text (`2031-01-01T18:00:00.000Z`) for a Moscow audience. `event.updated` already has the same flaw, but this is the primary club-wide announcement.
**Why it matters**: Poor, error-prone copy for every recipient; members may misread the time zone.
**Suggested fix**: Format the date/time for the club time zone in the Russian locale (single shared formatter) when building the payload or in the consumer; keep ISO only in structured fields.

### 🟡 `format`/`timeControl` produce awkward text for non-tournaments, `apps/server/src/modules/events/application/events.service.ts:~320-326`

**Problem**: For club nights and lectures `timeControl` is `""`, so the default template renders `клубный вечер, ` with a dangling comma. `format` is just `regulationLine(...)`, which for tournaments already includes the time control, so it is duplicated (`…, 5 тур., 10+5, 10+5`).
**Why it matters**: Visibly sloppy output in the default copy for the most common event type.
**Suggested fix**: Make `format` the system/rounds label only and fill `timeControl` separately, or adapt the default template/renderer to drop empty segments.

### 🟡 One failing recipient stalls the whole announce, `apps/server/src/modules/notifications/application/event-outbox.consumer.ts:117-139`

**Problem**: The per-user `dispatch` loop has no per-recipient error handling (the broadcast consumer has `try/catch` and counters). A persistent throw for one user aborts the chunk before the cursor advances; the row is retried every tick and members after that cursor never receive the announcement. Duplicates are prevented by per-user keys, but progress is not.
**Why it matters**: A single bad row (e.g. DB constraint, malformed profile prefs) can block a club-wide send indefinitely, with only a `warn` log.
**Suggested fix**: Catch per recipient, log with the outbox id, advance the cursor; track failures if useful. Same pattern is already used in `processBroadcast`.

### 🟡 Announce status check is outside the claim transaction, `apps/server/src/modules/events/application/events.service.ts:~298-306`

**Problem**: `loadEnriched` + status check happens before `claimEventAnnounce`; a concurrent cancel/complete between read and write still enqueues the announce. The spec says status/outbox/audit should be atomic.
**Why it matters**: Narrow race, but combined with no consumer-side re-check (see Major above) it makes the window unbounded.
**Suggested fix**: Re-check status inside the claim transaction (`SELECT … FOR SHARE`/conditional on the event row), or rely on the consumer guard and document it.

### 🟡 Duplicate Idempotency-Key validation, `apps/server/src/modules/events/http/admin-events.controller.ts:136-143` and `events.service.ts:299-304`

**Problem**: The same header check and error body exist in both controller and service.
**Why it matters**: Two places to keep in sync; the controller one makes the service branch dead from HTTP.
**Suggested fix**: Keep a single validation point following the existing register/unregister convention.

## Nits

- ⚪ `apps/server/src/modules/notifications/application/event-outbox.consumer.ts:99` Hard-coded Russian fallback `"мероприятие"` duplicates the one in `processRow`; use a shared constant.
- ⚪ `apps/server/src/modules/events/application/events.service.test.ts` `store.claimEventAnnounce` is both declared in the mock object and reassigned in `beforeEach`; keep one.

## Strengths

- Clean module boundaries: the `events` module writes only its own tables and the outbox; `notifications` stays the sole sender; no new cross-module imports.
- Audit is written via `afterWrite(tx)` in the same transaction as the outbox insert, and only when the claim is new, so a replay cannot produce a second audit row or outbox row.
- Consumer reuses the proven 25-user cursor pattern with deterministic per-user idempotency keys, so crash/retry cannot double-send within one outbox row.
- Bot text goes through `MessageTemplatesService.render` + `truncateBotText`, and the Telegram client sends plain text (no parse mode), so user-controlled titles are not an injection vector. Registry flag, push eligibility, inbox copy, audit action and i18n strings are all updated consistently.

## Test coverage

`pnpm --filter @lcc/server exec vitest run` for `events.service.test.ts` and `src/modules/notifications` passes (11 files, 49 tests). Covered: `EventsService.announce` happy path (store call shape) and draft rejection (409 `event_announce_forbidden`), and the `wired:true` registry flag. Not covered: the consumer fan-out/cursor logic, the store's idempotent replay branch and transactional audit, the controller header guard, `registration_closed` acceptance, push eligibility/inbox copy for `event.announce`, and the admin UI. Existing tests assert mocks (`claimEventAnnounce` resolved value) more than behavior for AC-2.
