# Review, feat/events-calendar, 2026-11-27

**Reviewed by**: Claude Opus 5.5 (author on unknown model)
**Scope**: 27 files (feature 12 paths only), uncommitted
**Verdict**: Changes requested

## Summary

The change adds the events module: admin create/patch/publish/cancel/complete, the member calendar, event detail and ICS download, the home `nextEvent` card, plus admin A06 and web S08/S09 screens. Layering, RBAC decorators, contracts and the membership → events dependency direction are clean. The main problems are status transitions: they read the status, then update without a status condition, and write the audit row outside the transaction. The events module also writes the `tournaments` table, which the `tournaments` module owns. A poller promise with no rejection handler can crash the worker. Most branching and security paths the spec lists as critical tests have no tests.

## Major

### 🟠 Status transitions race and audit is written outside the transaction, `apps/server/src/modules/events/application/events.service.ts:180-253`

**Problem**: `publish`, `cancel` and `complete` load the event, call `assertTransition` in memory, then run an unconditional `UPDATE … WHERE id = ?` (`event.store.ts:128-148`, `cancelWithOutbox` at `event.store.ts:187-208`). `audit.write` runs afterwards on the root connection, even though `AuditWriter.write` accepts a transaction executor and its doc comment says to prefer it.
**Why it matters**: If a cancel and a complete run at the same time, both pass the check and the last write wins, so a `completed` event can end up `cancelled`. A double-clicked cancel inserts two `event.cancelled` outbox rows. If the audit insert fails, the state change has already been committed with no audit row, which breaks the rule that critical actions are audited. Invites set the precedent of writing audit in the same transaction.
**Suggested fix**: Run each transition in one transaction. Use `UPDATE … WHERE id = ? AND status IN (allowed from-statuses) RETURNING`, or `SELECT … FOR UPDATE` and then the domain check. Map zero updated rows to `event_invalid_transition`, and pass `tx` to `audit.write`. Do the same for `update` and `create`, where `insertEvent` already opens a transaction.

### 🟠 events writes the `tournaments` table owned by the `tournaments` module, `apps/server/src/modules/events/infra/event.store.ts:62-75, 150-185`

**Problem**: `insertEvent` and `upsertTournament` insert into and update `tournaments`. Spec 0002 (ownership table, line 93) assigns `tournaments` and `games_results` to the `tournaments` module. Spec 0001 says "Модуль A не пишет в таблицы модуля B". Spec 0014 picks "optional 1:1 tournament row" but never amends ownership.
**Why it matters**: Two modules writing one table is exactly what the boundary rule prevents. When feature 21 adds tournament status, tiebreaks and publication, the two writers will diverge. `tournaments` depends on `events`, so the obvious fix (events calling tournaments) would create a cycle.
**Suggested fix**: Route this through `/architect`. Either move ownership of the tournament _settings_ (system, time control, rounds, rating policy) to `events` in 0002/0001 and record it as an ADR or Assumed, or have `tournaments` create its row from an `event.created` outbox message. Do not leave it silently contradicting the spec.

### 🟠 Outbox poller drain promises have no rejection handler, `apps/server/src/modules/notifications/application/outbox-poller.service.ts:27-35`

**Problem**: `void this.eventConsumer.drain().then(...)` has no `.catch`. The same applies to the two existing consumers this line copies. `EventOutboxConsumer.drain` has no internal try/catch, and the server has no `unhandledRejection` handler. Intervals also overlap: there is no in-flight guard.
**Why it matters**: Node's default `--unhandled-rejections=throw` turns a brief Postgres outage into a worker crash loop, which also stops application and lead notifications.
**Suggested fix**: Add `.catch` that logs each drain, or wrap the tick in an async function with try/catch. Skip a tick while the previous one is still running.

### 🟠 Spec's critical tests and security branches are untested, `apps/server/src/modules/events/application/events.service.test.ts`

**Problem**: The tests cover the transition table, ICS, the regulation line, `events.manage`, and a create plus publish happy path. These are missing from the spec's "Critical tests" table and the branching logic:

- Visitor/member 403/200 on `GET /v1/events*` (`events.readCalendar` wiring on all three routes plus `membershipReadHome`).
- Cancel happy path that inserts the outbox row with no PII.
- `getMember` and `getIcs` returning 404 for a `draft` event (draft confidentiality).
- `update` rejecting a non-editable status and an archived venue.
- `publish` from a non-draft status mapping to `event_invalid_transition`.
- Home `nextEvent` after publish.
- Store-level filtering of `MEMBER_LIST_STATUSES` and tabs (the "list filters" test only checks the arguments passed to a mock).

**Why it matters**: The rubric treats untested security and branching logic as Major. Draft leakage and RBAC are exactly what a refactor breaks silently. `verify.md` marks AC-2/AC-3/AC-5 as "met" based on code reading.
**Suggested fix**: `/test` should add service tests for each branch above and an e2e or controller test for 403/200. Split the combined "rejects cancel … and publishes" test and assert outcomes rather than `toHaveBeenCalled()`.

## Minor

### 🟡 Rapid/blitz filter uses a free-text regex that the spec does not describe, `apps/server/src/modules/events/infra/event.store.ts:262-268`

**Problem**: Spec 0014's Decision says rapid/blitz map to `type=tournament` (Assumed). The code also regex-matches `timeControl` against `rap|рап` and `blitz|блиц`, and filters in memory. The admin default `"rapid 15+10"` (`EventsPage.tsx:27`) is what makes it work.
**Why it matters**: A tournament entered as `15+10` disappears from both the Rapid and Blitz filters, so members miss events. The behaviour is undocumented coupling to whatever text an admin types.
**Suggested fix**: Follow the spec (rapid/blitz means all tournaments), or add a real subtype through `/architect` and update the spec.

### 🟡 No ordering validation between cutoffAt and startAt, `apps/server/src/modules/events/application/events.service.ts:70-78, 159-160`

**Problem**: Create and patch accept `cutoffAt > startAt` and a `startAt` in the past. Patching `startAt` keeps the old cutoff, which can now fall after the new start.
**Why it matters**: Feature 13 registration will rely on `cutoffAt`, and the invalid states it inherits will be hard to clean up.
**Suggested fix**: Add a domain rule (`cutoffAt <= startAt`), check it on create and on the merged result of a patch, and return a typed 400.

### 🟡 Tournament payload accepted for non-tournament types, `packages/contracts/src/index.ts` (`CreateEventBodySchema`, `PatchEventBodySchema`) and `events.service.ts:166-168`

**Problem**: A `lecture` can be created or patched with `tournament`, which writes an orphan tournament row that is never shown (the regulation line ignores it).
**Suggested fix**: Reject `tournament` unless `type === "tournament"`, in both the contract refine and the service.

### 🟡 `:id` route params are not validated as UUIDs, `apps/server/src/modules/events/http/events.controller.ts:34-48` and `admin-events.controller.ts:61-119`

**Problem**: `/v1/events/abc` sends `'abc'` to a `uuid` column. Postgres rejects it with error 22P02, and there is no exception filter, so the client gets a 500.
**Suggested fix**: Use `ParseUUIDPipe`, as `admin-members.controller.ts:83` already does.

### 🟡 Event lists are unbounded, `apps/server/src/modules/events/infra/event.store.ts:210-270`

**Problem**: The admin list and the member "past" tab return every row, plus a tournament lookup per page. `EventListResponseSchema` has no `nextCursor`, unlike the members and leads lists.
**Why it matters**: The past tab grows forever, and changing the contract later is a breaking change.
**Suggested fix**: Add cursor pagination now (`startAt`, `id`), with `nextCursor` in the contract.

### 🟡 No endpoint for published → registration_closed, `apps/server/src/modules/events/http/admin-events.controller.ts`

**Problem**: The spec's status table lists this transition (Assumed "via PATCH status"). `PatchEventBodySchema` has no `status` field and there is no dedicated endpoint, so the state is unreachable.
**Suggested fix**: Add `POST …/close-registration`, or explicitly defer it in the spec's Follow-up.

### 🟡 events reads the `venues` table directly, `apps/server/src/modules/events/infra/event.store.ts:94-126, 214-226`

**Problem**: `findVenueBits` and the list joins select from `venues`, while `create` and `update` go through `VenuesService`. Spec 0001 says foreign data comes through the owning module's public method. Only writes are explicitly forbidden, so this is a soft violation.
**Suggested fix**: Batch-read venues through a `VenuesService.getSummaries(ids)` call, or record the read join as an accepted exception in 0001.

### 🟡 `event.cancelled` messages are acked and dropped, `apps/server/src/modules/notifications/application/event-outbox.consumer.ts:30-38`

**Problem**: The consumer marks rows published without fanning out. That is harmless today, because there are no registrations. Once feature 13 ships before feature 16, real cancellations will be permanently swallowed.
**Suggested fix**: Leave the rows unacked until a handler exists, or add a feature 13 follow-up to replace this before registrations go live.

### 🟡 ICS escaping and line folding are incomplete, `apps/server/src/modules/events/domain/ics.ts:22-28, 30-56`

**Problem**: `\r` is not escaped, so a CRLF description becomes a bare CR, which some parsers treat as a line break that allows property injection. Lines are not folded at 75 octets (RFC 5545 §3.1), and long Cyrillic descriptions exceed that.
**Suggested fix**: Normalise `\r\n` and `\r` to `\n` before escaping, and fold lines on octet length.

### 🟡 Web calendar: stale responses and missing dates, `apps/web/src/features/events/EventsScreen.tsx:31-60, 176-193`

**Problem**: Fast tab or filter switching lets an older response overwrite a newer one, because there is no cancelled flag or AbortController. The list keeps rendering previous items while loading or after an error. List rows show no date, so custom-titled events have no visible time in a calendar.
**Suggested fix**: Ignore stale responses, hide the list while loading or on error, and show `formatDateTime(startAt)` in each row.

### 🟡 ICS link bypasses the platform layer, `apps/web/src/features/events/EventsScreen.tsx:113`

**Problem**: A plain `<a href>` to an attachment often does nothing inside the Telegram WebView. The project rule says platform differences live in `src/platform/*`.
**Suggested fix**: Expose an `openExternal`/`downloadFile` helper in the platform layer (Telegram `openLink` in the Mini App, the anchor in the PWA).

### 🟡 Admin form defaults to an archived venue and uses browser time zone, `apps/admin/src/features/events/EventsPage.tsx:47, 63`

**Problem**: `setVenueId(vn.data.items[0].id)` reads the _unfiltered_ list. If the first venue is archived, the select shows a different option than the state holds, and create fails with `venue_archived`. `new Date(datetime-local)` uses the admin's browser time zone, while the product and default titles assume Europe/Moscow.
**Suggested fix**: Default from the filtered list, and build the instant explicitly in Europe/Moscow (or show the time zone in the label).

### 🟡 Admin list has untranslated strings and no edit UI, `apps/admin/src/features/events/EventsPage.tsx:212-214, 261`

**Problem**: Raw `ev.status`, raw ISO `ev.startAt` and the enum labels `swiss`/`round_robin`/`free_play` are rendered directly, against the rule that strings come only from `packages/i18n`. AC-2 PATCH exists on the server, but A06 has no edit form, so a mistake requires cancelling and recreating the event.
**Suggested fix**: Use `t("status.event.*")`, `formatDateTime` and i18n system labels, and add a minimal edit form or defer it in the spec.

## Nits

- ⚪ `apps/server/src/modules/events/application/events.service.ts:225-231`: put the cancel reason in the audit `reason` column instead of `metadata`.
- ⚪ `apps/server/src/modules/events/infra/event.store.ts:288`: `nextEvent` also includes `registration_closed`, which is reasonable, but the spec says "published". Align the spec.
- ⚪ `apps/server/src/modules/membership/http/home.controller.ts:26-28`: the three awaits are independent and could run in `Promise.all`.
- ⚪ `apps/web/src/styles.css` (`.bottom-nav`): 4-column grid, but EventsScreen renders 2 buttons. Hard-coded `#fff`/`#ddd` fallbacks bypass the tokens.
- ⚪ `apps/web/src/features/events/api.ts:31,49` and `apps/admin/src/features/events/api.ts:26`: `Origin` is a forbidden request header that browsers silently drop.
- ⚪ `apps/admin/src/features/events/EventsPage.tsx:97`: `window.prompt` for the cancel reason. An inline form would allow validation and i18n of the error.
- ⚪ `packages/contracts/src/index.ts` (`EventTournamentBodySchema`): `rounds` min 0 allows a zero-round tournament.
- ⚪ `apps/server/src/modules/events/application/events.service.test.ts:88`: one test asserts two unrelated behaviours.

## Strengths

- Clean module wiring: `events` exports only `EventsModule` and `EventsService`, membership → events has no back edge, and the domain (`status`, `regulation`, `ics`, `title`) is pure and Nest-free.
- RBAC lives on the server: every admin route stacks `AdminClientPolicy.adminSurface` and `MatrixPolicy.eventsManage`, and member routes use `eventsReadCalendar`. Drafts are excluded from list, detail and ICS on the server side, not in React.
- The cancel state change and the outbox insert share one transaction, and the payload carries only `eventId` and an idempotency key (no PII). BR08 comes from `settings`, not code.

## Test coverage

Covered: the transition table and editability, the regulation line, ICS SUMMARY/DTSTART/STATUS, the `events.manage` policy, create with the default title and BR08 cutoff (asserted only weakly via `toContain` and `toHaveBeenCalled`), blank cancel reason rejected, publish from draft, null `nextEvent`, and the arguments passed for the rapid filter.

Not covered:

- The RBAC 403/200 wiring on member routes.
- Draft 404 on detail and ICS.
- The cancel happy path and its outbox row.
- Invalid transitions mapped to 400.
- `update` branches (non-editable status, archived venue, tournament upsert).
- Store queries (status/tab/type filters, ordering, the rapid/blitz regex).
- `getNextEventSummary` with data, and the home controller merge.
- `EventOutboxConsumer` and the poller.
- Web/admin UI.
