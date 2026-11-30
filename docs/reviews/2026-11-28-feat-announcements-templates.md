# Review, feat/web-push (feature 25 / spec 0029), 2026-11-28

**Reviewed by**: Claude Sonnet 5.5 (author model not stated)
**Scope**: ~45 files (spec 0029 slice only, listed paths and co-located tests), uncommitted vs `main` (merge base `f9ddaf5`)
**Verdict**: Blocked → **Addressed** (same day follow-up)

## Follow-up (blockers + majors fixed)

After the review, the following were applied before Document/Sync:

- **Blocker**: `MessageTemplatesService.resolveBody` / `render` always read the DB (no cross-process cache).
- **Poller**: re-entrancy guard (`draining`) so ticks do not overlap.
- **Chunk + 429**: consumer processes one CHUNK (25) per tick with cursor in outbox payload; `NotifyDispatch` sleeps on Telegram `retry_after` and retries.
- **Concurrent publish**: conditional SQL transition + `afterWrite` audit in the same txn.
- **Audit txn**: patch / publish / unpublish / template upsert write audit via `afterWrite(tx)`.
- **wired flags**: only `club.announcement` and `broadcast.manual` are `wired: true`.
- **A10 UI**: edit form (title+body), notify checkbox, stable broadcast idempotency key + pending guard, template default/placeholders, i18n reasons/statuses.
- **Tests**: consumer unpublish-skip + fan-out; template cross-process render; content/templates afterWrite paths. Typecheck + 49 feature tests green.

Remaining items in this file are **minors/nits** (400 vs 422, deep links, feed pagination CSS, etc.) and are not merge blockers for this slice.

## Summary (original review)

The slice adds announcements (soft unpublish, member feed/home, outbox fan-out), editable message templates, a channel matrix and idempotent manual broadcasts. The module layout is clean: `content` has no Nest import of `notifications`, the edges in 0001 match, the domain helpers are pure and tested, the contracts are Zod-based and the broadcast replay is correct in the sequential case. The headline problem is that template edits made through the API process never reach the worker process that actually delivers messages (AC-4). The fan-out also has real operational gaps: the poller can run overlapping fan-outs, Telegram 429 is not handled, and publish can double-enqueue. Several registry/UI claims overstate what is wired, and the delivery consumer has no tests at all.

## Blockers

### 🔴 Template edits are invisible to the delivery process (per-process cache never refreshed), `apps/server/src/modules/notifications/application/message-templates.service.ts:26-36, 98-102`

**Problem**: `MessageTemplatesService` keeps templates in an in-memory `Map` that is filled once in `onModuleInit` and updated only by `patch()` in the _same process_. The admin `PATCH /v1/admin/message-templates/:key` runs in the `api` role. `AnnouncementOutboxConsumer.render()` runs in the `worker` role (the poller is enabled only for `ROLE=worker`, or `api` when `APP_ENV=local`). `refreshCache()` has no other caller. In the deployed topology (api + worker, per AGENTS.md) the worker keeps serving the seed or startup bodies until it restarts.
**Why it matters**: AC-4 ("Template PATCH then delivery uses new body", and the spec note "load templates once per consumer tick") fails in production. It works locally only because the API process also runs the poller. Admins would edit copy, see it saved, and members would keep getting the old text, with no signal.
**Suggested fix**: Follow the spec: reload the map from the DB at the start of each consumer drain/tick, or read the row on resolve with a short TTL, instead of relying on cross-process cache coherence. Add a test that patches via one service instance and renders via another, backed by the same store stub.

## Major

### 🟠 Poller can run overlapping fan-outs of the same outbox row, `apps/server/src/modules/notifications/application/outbox-poller.service.ts:27-80`, `announcement-outbox.consumer.ts:39-60`

**Problem**: `setInterval(…, 3000)` fires `drain()` without an in-flight guard. `drain()` selects unpublished rows with no claim or lock (`FOR UPDATE SKIP LOCKED`, status, or lease), and `processRow` only sets `publishedAt` after the entire club loop. A fan-out that takes longer than 3 s (sequential Telegram sends) is picked up again by the next tick, and again, and so on. The same applies if the API process (local role) and a worker both run.
**Why it matters**: Per-user idempotency prevents duplicate member messages. It does not prevent concurrent runs from hammering the Bot API (more 429s), and it makes `BROADCAST_DELIVERED` fire several times with wrong counts (later runs report `sent=0, skipped=N`). The audit trail for a mass message becomes unreliable.
**Suggested fix**: Add a re-entrancy guard in the poller (skip a tick while one is running) and claim rows (`UPDATE … SET claimed_at … WHERE published_at IS NULL AND claimed_at IS NULL RETURNING`, or `SKIP LOCKED` in a transaction). Write the delivered audit once, tied to the claim.

### 🟠 Spec'd chunking and Telegram 429 handling are not implemented, `announcement-outbox.consumer.ts:94-123, 148-176`, `notify-dispatch.service.ts:188-220`, `infra/telegram-bot.client.ts:34-52`

**Problem**: AC-3.6 requires 25 recipients per worker tick and honoring `retry_after` on 429. The consumer loops over the whole membership in one call (`CHUNK` only pages the DB query). A 429 reply is not detected: `dispatch()` marks the bot row `failed` (attempts=1) after the idempotency key is already claimed, so the user is never retried, and the loop continues straight into more 429s. The client types `retry_after` but nothing reads it.
**Why it matters**: On a real club roster, a broadcast hits Telegram's ~30 msg/s limit. Members silently lose the bot copy (in_app is still written), and the failure is only a log line.
**Suggested fix**: Process one chunk per tick and persist the cursor (or leave the row pending until all chunks are done). On 429, sleep or defer by `retry_after` and retry that recipient. Consider claiming the idempotency key only after the in_app row is written, or record the bot attempt as retryable.

### 🟠 Concurrent publish can enqueue two fan-outs, `apps/server/src/modules/content/infra/announcement.store.ts:143-180`

**Problem**: `publish()` reads the row in a transaction with a plain `SELECT` (no `FOR UPDATE`) and then runs an unconditional `UPDATE … WHERE id = ?`. Under READ COMMITTED, two concurrent publishes (double-click, retry) both pass the check; the second `UPDATE` waits for the first's lock and then also succeeds. Each inserts an `announcement.published` outbox row with its own `publishedAt`, so the idempotency keys differ.
**Why it matters**: The whole club is notified twice for one announcement, and the 409 `already_published` guarantee in AC-1 is not enforced by the database. This contradicts the invariant "publish fan-out is idempotent".
**Suggested fix**: Make the transition conditional in SQL (`WHERE id = ? AND (published_at IS NULL OR unpublished_at IS NOT NULL)` and check the returned row), or `SELECT … FOR UPDATE`. Add a concurrency test at the store level.

### 🟠 Audit rows are not written in the same transaction as the change, `content/application/content.service.ts:70-83, 108-121, 125-140`, `message-templates.service.ts:80-86`

**Problem**: AC-1 explicitly requires `ANNOUNCEMENT_UPDATE` audit "same txn as write", and the project rule (and `AuditWriter` doc) is to pass the transaction executor for critical actions. `patch`, `publish` (the outbox insert is transactional but the audit is not), `unpublish` and the template `patch` all write the audit after the data write, outside any transaction. `BroadcastService` does it correctly (`audit.write(…, tx)`), which shows the gap.
**Why it matters**: A failure between the write and the audit leaves an unaudited publish, unpublish or template change, and a mass-notification publish with no audit entry. Audited admin actions are a stated invariant.
**Suggested fix**: Move the audit insert into the store transaction (pass `tx`), or open a transaction in the service around write plus audit, for patch, publish, unpublish and template upsert.

### 🟠 Registry claims every template is `wired: true`, but only two keys are consumed, `apps/server/src/modules/notifications/domain/default-templates.ts:11-136`

**Problem**: `templates.render()` is called only for `club.announcement` and `broadcast.manual`. The application, registration, seat_offer, event.* and membership.* consumers still use TS copy (no references to `MessageTemplatesService` outside the announcement consumer). Yet all of those keys are `editable: true, wired: true`; only `event.announce` is `wired: false`. The admin UI shows the "unwired" badge from this flag.
**Why it matters**: An admin edits `event.cancelled` or `application.approved`, gets a success response, and nothing changes for members. The spec says other keys may be unwired in this slice "(registry `wired` flag)", so the flag must be truthful. As it stands it misleads the operator, which is the main purpose of the badge in AC-6.
**Suggested fix**: Set `wired: false` for every key whose consumer does not resolve through `MessageTemplatesService` (or wire event cancel/update/reminder, which the spec lists as optional). Consider rejecting or warning on edits for unwired keys.

### 🟠 Broadcast UI can double-send and its idempotency key does not protect retries, `apps/admin/src/features/content/ContentPage.tsx:114-135`

**Problem**: A new `crypto.randomUUID()` is generated on every submit, and there is no in-flight/disabled state on the form. A double click or a retry after a network failure produces a second key, so the server-side replay protection (AC-5) never engages. The estimate is also shown only above the form and is not part of the confirmation text.
**Why it matters**: Mass messages to the whole club are irreversible, and the spec calls out "accidental double-send risk". A key that is regenerated per attempt does nothing against it.
**Suggested fix**: Generate the key once per form draft (reset after a confirmed success), disable submit while pending, and reuse the same key on retry. Show the recipient estimate in the confirm step.

### 🟠 A10 admin UI does not meet AC-6, `apps/admin/src/features/content/ContentPage.tsx:83-92, 213-232, 246-262, 292-297`

**Problem**:

- Announcement edit is a `window.prompt` for the **title only**; the body cannot be edited (AC-1/AC-6: "edit").
- Templates tab does not show `defaultBody` or `allowedPlaceholders`, which AC-6 requires ("show default"), and offers no reset-to-default.
- The notify option for re-publish is a `window.confirm` where Cancel silently means `notify=false` (it does not abort), instead of a checkbox.
- Broadcast reasons render raw enum values (`club_notice`, …), and announcement status shows the raw enum (`({row.status})`), which breaks the "all strings in `packages/i18n`" rule (the Russian status labels exist but are unused in the list).
  **Why it matters**: The feature is not shippable as the acceptance criteria describe, and the hardcoded strings violate a project rule that i18n tests are meant to protect.
  **Suggested fix**: Add an edit form (title and body), render default body and placeholders in the template editor, replace the confirm with a notify checkbox, and add i18n keys for reasons and statuses.

### 🟠 Delivery consumer and fan-out critical paths have no tests, `apps/server/src/modules/notifications/application/announcement-outbox.consumer.ts` (no co-located test), `content/infra/announcement.store.ts`

**Problem**: With the test signal `configured`, the spec's "Critical tests" table is largely uncovered. There is no test for the consumer: unpublish before consume → no sends; suspended after publish → not notified; per-recipient channel override; truncation; chunk paging; broadcast delivered counts. There is no test that `store.publish` writes the outbox exactly once and not on `notify=false`: `ContentService` tests mock the store, so they only prove the flag is forwarded. `NotifyDispatchService.channelOverride` and the announcement `link` have no test either.
**Why it matters**: These are the branching, security-relevant and idempotency-relevant paths (AC-3, AC-5). The blocker and the major findings above would have surfaced under tests.
**Suggested fix**: Add consumer tests with stubbed `ContentService`, `MembershipService`, `ProfileSeedService` and `NotifyDispatchService`. Cover unpublished-skip, matrix per reason, cursor paging across more than one chunk, and delivered counts. Add a store-level or integration test for the outbox-on-notify behavior.

## Minor

### 🟡 Validation failures return 400, but spec says 422, `content/http/admin-announcements.controller.ts:57-63, 72-78`, `notifications/http/admin-message-templates.controller.ts:32-38`, `admin-broadcasts.controller.ts:34-39`

AC-1, AC-4, AC-5 and the API table specify 422 for invalid body, empty template and missing reason. Controllers throw `BadRequestException` (400) (the repo's other controllers do the same). Either align the code to the spec or amend the spec; the missing-reason case in "Critical tests" is currently 400.

### 🟡 Non-UUID ids and cursors produce 500, `content/http/announcements.controller.ts:25`, `admin-announcements.controller.ts:67-69, 83-90, 101-104`, `content.service.ts:220-243`

`@Param("id")` has no `ParseUUIDPipe` (the events controller uses it), and cursor ids are cast to `uuid` by Postgres without validation. `GET /v1/announcements/abc` or a malformed cursor surfaces as a database error (500). Validate with `ParseUUIDPipe` and a UUID check in cursor decoding.

### 🟡 Unpublish of a missing id returns 409 instead of 404, `content.service.ts:125-133`, `announcement.store.ts:185-197`

The conditional update returns null for both "not found" and "not published". Distinguish them (the spec says 409 only for "not published").

### 🟡 Delivery details differ from AC-3, `announcement-outbox.consumer.ts:90-92`, `notify-dispatch.service.ts:186, 226-230`

- In-app payload `text` is the bot text truncated to 3800, whereas the spec says in_app keeps the full body (body max 8000).
- The bot button always opens `APP_ORIGIN`, and push `url` is `/`, so the "bot button uses the same" deep link and push-click to the announcement are not implemented.

### 🟡 Broadcast delivered counters and error handling are unreliable, `announcement-outbox.consumer.ts:140-184`

`claimed === false` is counted as "skipped", but it means "already processed", not "skipped by pref". `catch {}` hides the error and gives no log or user id, and failed recipients are never retried (the key is already claimed). `BROADCAST_DELIVERED` is written before `markPublished`; a crash between them re-runs and writes a second audit row with misleading counts. Count by actual per-channel outcome and log failures.

### 🟡 Broadcast idempotency edge cases, `broadcast.service.ts:62-69, 80-81, 143-160`

The mismatch check ignores `note`, so the same key with a different note replays silently. `recipientEstimate` is read before the transaction (spec: same txn). A concurrent loser that hits `onConflictDoNothing` skips the mismatch check altogether.

### 🟡 Web feed has no pagination and a list/detail rendering glitch, `apps/web/src/features/home/AnnouncementsScreen.tsx:36-46, 87-96`

`nextCursor` is ignored, so only the first 20 announcements are reachable. Opening an item from the feed sets `detail` while the list stays rendered (`!announcementId` is still true), so the detail shows above the full list, and there is no way back to the list except leaving the screen. Non-404 failures on item open are silent.

### 🟡 Admin and web CSS classes are not defined, `ContentPage.tsx` (`admin-tabs`, `row-actions`, `event-list`, `stack`), `AnnouncementsScreen.tsx` (`announcement-body`, `linkish`)

No matching rules were found in the stylesheets for `admin-tabs`, `row-actions`, `announcement-body`, `linkish`, or admin `event-list`/`stack`. Tabs and the announcement `<pre>` (long unwrapped lines on mobile) will be unstyled.

### 🟡 Migration lacks the spec'd partial index, `apps/server/drizzle/0003_sharp_jimmy_woo.sql`

The "Data model sketch" calls for an index on `(published_at desc, id desc)` where published and not unpublished. Neither the schema nor the migration defines it. Fine at current scale, but it is a documented requirement.

### 🟡 Per-recipient query overhead, `announcement-outbox.consumer.ts:103, 155`, `notify-dispatch.service.ts:76`

`getNotificationPrefs` is read in the consumer and again inside `dispatch` for each user, plus `push.listActive` and a telegram lookup. Pass prefs through (or batch-load per chunk) to halve the round trips on large fan-outs.

### 🟡 Test asserts the wrong bound, `content/application/content.service.test.ts:81-85`

"caps at 160 code points" checks `≤ 160`, while the spec is ≤159 plus `…`. `body-preview.test.ts` covers this more precisely, so remove or fix the weaker duplicate.

## Nits

- ⚪ `apps/server/src/modules/content/infra/announcement.store.ts:134-136`, `listPublishedForHome` is a one-line wrapper; inline it.
- ⚪ `apps/server/src/modules/notifications/application/message-templates.service.ts:20-21`, `seedDefaults` runs N sequential inserts on every boot of both api and worker; a single multi-row `ON CONFLICT DO NOTHING` is enough.
- ⚪ `apps/web/src/features/home/announcements-api.ts:31-39`, the detail response type is inline; add a `MemberAnnouncementDetailSchema` to contracts so the type is not hand-written.
- ⚪ `apps/server/src/modules/content/http/*` and `home.controller.ts`, `clampLimit` is copy-pasted between two controllers.
- ⚪ `apps/web/src/features/home/*`, spec AC-2 says routes `/announcements` and `/announcements/:id`; the implementation uses in-component screen state (consistent with other web screens, but the spec wording should match).

## Strengths

- Module boundaries are respected: `content` imports only `access`/`audit`, `notifications` consumes `ContentService`/`MembershipService` via public `index.ts`, and the 0001 map matches the code.
- Pure domain helpers (`bodyPreview`, status derivation, channel matrix, `renderTemplate` with single-pass and unknown-placeholder semantics, `DEFAULT_TEMPLATES` as single source for seed and fallback) are small, well named and unit-tested.
- Soft unpublish is done correctly: member list/detail filter on both timestamps, 404 for hidden rows, `no-store`, and the consumer re-checks visibility before fan-out.
- Broadcast request path is transactional (idempotency claim, outbox and audit in one `tx`), with no recipient PII in the audit metadata. The admin RBAC (`adminSurface`) is applied on every admin route.
- Push body uses the title only and the safety push ignores `webPush`, as in the matrix.

## Test coverage

Covered: `bodyPreview`/status/visibility (domain), `ContentService` flag logic with a mocked store (draft, publish notify default, re-publish `notify=false`, 409s, empty PATCH, member 404 for draft, `isPublished`), `MessageTemplatesService` (list, patch + audit, unknown placeholder, unknown key, fallback render), channel matrix, `renderTemplate`/`extractPlaceholders`, push-eligibility additions, inbox announcement links, and `BroadcastService` (preview, missing key, replay, 409 mismatch, new send), all against mocks.

Not covered (AC-3, AC-4, AC-5): the announcement/broadcast consumer (unpublish-before-consume, suspended-before-consume, chunk paging, matrix per reason, delivered counts); outbox-once-per-notify-publish at the store level; the cross-process template freshness (the blocker); `NotifyDispatchService.channelOverride`; poller re-entrancy; concurrent publish; audit atomicity; no UI tests for A10 or the member feed. Several of the covered tests assert mock interactions (`toHaveBeenCalled`) rather than data written.
