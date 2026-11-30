# Review, feat/applications, 2026-11-27

**Reviewed by**: Claude Sonnet (fresh review pass, read-only; author on Composer)
**Scope**: about 30 files, feat/applications vs main (merge base `f9ddaf5`; commit `9d44afb` plus uncommitted edits to `applications.service.ts` / `applications.controller.ts` and untracked `applications.service.test.ts`, `applications.live.test.ts`, `apps/server/scripts/probe-applications.mjs`). Covers `apps/server/src/modules/applications/**`, `access` principal/matrix/loader, `invites` `listRedemptionsForUser`, `profiles` `ConsentsService`, audit actions, `packages/contracts` + `packages/i18n` application strings, `apps/web/src/features/application/**` + `Bootstrap.tsx` + `InviteRedeemScreen.tsx`, `apps/admin/src/features/applications/**` + `AdminShell.tsx`, spec 0009.
**Verdict**: Changes requested (0 Blockers, 5 Major) → **majors addressed** 2026-11-27 (transition RETURNING; conditional PATCH; partial draft client; admin cursor+load more; self-review/empty-reason tests)

## Summary

The change delivers S04/S05/A03 end to end: draft create gated by an unused redemption, partial PATCH, submit with consent and completeness checks, admin needs-info/approve/reject with mandatory reason, self-review denial, outbox and audit rows written inside the state-change transaction, and a principal that keeps `approved` without membership as `candidate`. RBAC is enforced server-side on every route (`writeOwn` for candidate writes, `AdminClientPolicy` + `applicationsReview` for admin), owner scoping always comes from the session, and candidate DTOs hide `authorId`. The uncommitted AC-1 reorder (open application returns 409 before the base check) is correct. The headline problems: the conditional-update guard in `ApplicationStore.transition` is defeated by its own read-back check, so racing duplicate decisions "succeed" and write duplicate audit and outbox rows. PATCH and submit are not status-conditional and can lose edits. "Save draft" in the Mini App fails for any partially filled form. The admin list can never go past the first page. The critical race, self-review and rejection scenarios from the spec have no automated test.

## Major

### 🟠 Conditional UPDATE is bypassed: a losing racer still "succeeds" and writes audit and outbox, `apps/server/src/modules/applications/infra/application.store.ts:133-175`

**Problem**: `transition()` runs `UPDATE … WHERE id AND status IN (from)` without `RETURNING`, then re-selects the row and returns `null` only if `row.status !== input.to`. When two requests race toward the **same** target status (approve vs approve, reject vs reject, double-click submit, double withdraw), the loser's UPDATE affects 0 rows, but the re-read sees the winner's status, which equals `to`. The loser then inserts its own `application_messages` / `outbox_messages` row, calls `after()` (writes a second `APPLICATION_APPROVE` audit row attributed to the loser actor with the loser's reason), and the service returns 200 with the winner's row. Only racers heading to _different_ statuses (approve vs withdraw) hit the 409 path.
**Why it matters**: AC-4 requires "0 rows → `application_invalid_transition`" and "решение на строке окончательное". Here the audit log can record a decision by an admin whose reason was never stored, feature 11 would send duplicate Telegram notifications, and two admins both see success for the same decision. This is the exact concurrency guarantee the spec calls out.
**Suggested fix**: Use `UPDATE … RETURNING` (or check the affected-row count) and treat 0 rows as the conflict. Only then insert the message, outbox and audit rows. Add a live or store-level test for approve+approve, reject+approve and submit+submit running in parallel.

### 🟠 PATCH and submit are not status-conditional; read-merge-write loses edits, `apps/server/src/modules/applications/infra/application.store.ts:90-110` + `application/applications.service.ts:129-158, 190-200`

**Problem**: `updateCandidateData` does `UPDATE applications SET candidate_data = … WHERE id = $1` with no status guard. The status check happens earlier in `requireOwnOpenForWrite`/`patchMine` on a separate read. Consequences: (a) a PATCH that read `needs_info`/`draft` can land after a concurrent withdraw, approve or reject, silently editing the candidate data of a closed application; (b) two concurrent PATCHes each merge into the same stale `current` and one wins (lost update); (c) `submitMine` validates a snapshot `row`, then writes `candidateData: complete.value` from that snapshot in the transition patch, overwriting any PATCH that committed in between. The stored "submitted" data may differ from what the candidate last saved.
**Why it matters**: AC-2 limits edits to `draft|needs_info`, and the spec's invariant is "status mutations conditional". Admins could review data that is then edited after the decision, and users lose input on flaky mobile connections where retries overlap.
**Suggested fix**: Add `AND status IN ('draft','needs_info')` to the data update and use `RETURNING` (0 rows → `application_invalid_transition`). Do the merge in SQL (`candidate_data || $patch::jsonb`) or lock the row (`SELECT … FOR UPDATE`) inside the transaction. In submit, do not rewrite `candidateData` from the stale snapshot (re-read inside the same transaction, or only update status/`submittedAt`).

### 🟠 "Save draft" fails for any partially filled form (AC-2 not met in the real client), `apps/web/src/features/application/ApplicationFlow.tsx:128-149` + `packages/contracts/src/index.ts:230-236`

**Problem**: `onSave` always sends all five fields from `FormData`, using `""` for untouched ones (only `organization` is converted to `null`). `PatchApplicationBodySchema` declares `fullName`, `professionalCategory`, `about`, `contact` as `.trim().min(1)`, so `""` (or whitespace) yields 400 `validation_error`. The "Save draft" button is `type="button"`, so HTML `required` does not run. The user sees only the generic error. The live test passes only because it PATCHes four fully populated fields.
**Why it matters**: AC-2 says required-ness is checked on submit, not on each PATCH, and that PATCH is a partial merge. A draft you cannot save until every field is filled defeats the S04 draft flow. A whitespace-only value on the submit path also hits the 400 instead of an inline field error.
**Suggested fix**: Client: omit empty/unchanged fields from the patch (or send only dirty fields). Contract: decide explicitly. Either allow empty strings for PATCH (merge deletes the key, completeness is enforced by `validateCandidateDataComplete` on submit) or keep `min(1)` and make the client not send empties. Map `validation_error` to a field-level message. Add a test for "PATCH with only `fullName`".

### 🟠 Admin list cannot be paged and the cursor is unsafe, `apps/server/src/modules/applications/application/applications.service.ts:277-315` + `http/admin-applications.controller.ts:34-41` + `apps/admin/src/features/applications/ApplicationsPage.tsx:24-31`

**Problem**: (1) `nextCursor` is built from the last row whenever the page is non-empty, so the final page still returns a cursor and the client needs an extra empty fetch to learn it is done. (2) The controller never accepts `limit` (default 20 only). (3) The admin UI ignores `nextCursor` entirely: `reload()` stores `items` of page 1, with no "load more". Beyond 20 applications in a filter, the rest are unreachable. (4) `cursor` is split by `|` and `new Date(ts)`; garbage gives an Invalid Date and `toISOString()` throws `RangeError` → 500, and a non-UUID `id` makes Postgres fail on `::uuid` → 500. (5) The spec says sort `submitted_at DESC NULLS LAST, id DESC`, but the code sorts by `updated_at`, so resubmits and any `updatedAt` bump reorder the queue.
**Why it matters**: A3 is the review queue. Once the club has more than one page of pending applications, older ones become invisible in the UI. Malformed cursors give attackers (and bugs) a cheap 500 path.
**Suggested fix**: Fetch `limit + 1` rows to compute `nextCursor` (null on the last page). Validate cursor and `limit` with Zod (parse base64url JSON or strict `ts|uuid`; return 422 on bad input). Order and key the cursor by the spec's sort. Add a "Load more" control in the admin page. Validate `:id` as UUID (404 or 422) in both admin routes.

### 🟠 Spec-critical branches have no automated test (submit, consents, needs_info, decide, self-review, races), `apps/server/src/modules/applications/application/applications.service.test.ts`, `applications.live.test.ts`

**Problem**: `applications.service.test.ts` only covers `create()` with mocked store/invites. There are no tests for: `submitMine` (consent_required, application_incomplete, invalid transition), `patchMine`, `withdrawMine`, `needsInfo`/`decide` (reason required, `application_self_review`, invalid transition), `listAdmin`/cursor, the stale-status race, or the `canOpenApplication` / writeOwn matrix behavior for visitor vs candidate vs restricted. The live test is a single happy path (and is skipped without `DATABASE_URL`/`VALKEY_URL`). `verify.md` still lists "parallel withdraw vs approve", "self-review 403", and cooldown/new-redemption as unchecked, yet the "Critical test scenarios" table in the spec names them: withdraw → `application_invite_required`, needs_info → patch → submit, parallel approve+withdraw, self-review, reject without reason (spec says 422).
**Why it matters**: These are the branching, security-relevant paths (RBAC, status transitions, concurrency). AC-4 and AC-5 are effectively unverified, and the race bug above would have been caught by the parallel scenario.
**Suggested fix**: Add service tests (mocked store is fine for validation order) and live tests for the table in the spec, especially parallel approve/approve and approve/withdraw, self-review 403, withdraw then create → 403 `application_invite_required`, cooldown after reject, and reject without reason. Tick the verify items once they run.

## Minor

### 🟡 Validation errors return 400, the spec says 422 (and the service has dead 422 branches), `apps/server/src/modules/applications/http/applications.controller.ts:44-52` + `http/admin-applications.controller.ts:60-67, 83-89, 107-113` + `application/applications.service.ts:330-337, 380-387`

**Problem**: Controllers throw `BadRequestException` with `validation_error`, but spec 0009's error table says `validation_error` → 422. `verify.md` even records "reason required (400 without)". The service's `UnprocessableEntityException("validation_error")` blocks are unreachable because the schema already rejects empty message/reason.
**Why it matters**: Contract drift for clients and for the OpenAPI doc; two code paths for one error.
**Suggested fix**: Pick one (update the spec to 400 or return 422) and use a single mapping helper. Remove the dead branches or keep them as the only validator.

### 🟡 Outbox idempotency key from the spec is not implemented, `apps/server/src/modules/applications/infra/application.store.ts:165-173` + `apps/server/src/db/schema/infra.ts:30-43`

**Problem**: Spec 0009 requires an outbox idempotency key `{applicationId}:{eventType}:{updatedAt ISO}`. `outbox_messages` has no key column and the payload does not contain one, so consumers (feature 11) cannot dedupe. This amplifies the duplicate-row race above.
**Why it matters**: Project rule is "очередь с идемпотентностью" from the first feature.
**Suggested fix**: Add the key to the payload (or a unique column in a migration) and make the consumer contract explicit. Keep PII out of the Telegram payload as already specified.

### 🟡 Admin can read drafts and filter by `status=draft` before consent exists, `apps/server/src/modules/applications/http/admin-applications.controller.ts:34-48` + `infra/application.store.ts:184-191`

**Problem**: The list excludes drafts by default but `?status=draft` is accepted, and `GET /v1/admin/applications/:id` returns any status including `draft` with the full `candidateData` (about, contact). Consents are only recorded at submit.
**Why it matters**: PII minimization (152-ФЗ): operators can read personal data the user has not yet submitted or consented to share.
**Suggested fix**: Treat `draft` as not found for admin detail and reject it in the list filter (or document the intent in the spec).

### 🟡 Candidate in `needs_info` lands on the form without seeing the admin's message, `apps/web/src/features/application/ApplicationFlow.tsx:108-112, 285-292`

**Problem**: `phaseForApp` sends `draft` and `needs_info` to the `form` phase. Messages and `decisionReason` are only rendered in the `status` phase, reachable through a ghost "open status" button. The form shows just a "needs info" badge.
**Why it matters**: The whole point of needs_info is the question; AC-6 wants the candidate to see admin messages on S05.
**Suggested fix**: Render the latest admin message above the form for `needs_info` (or route `needs_info` to the status screen first with an "edit" CTA).

### 🟡 Cooldown is hardcoded, not read from `settings`, `apps/server/src/modules/access/infra/principal.loader.ts:15-25` + `access/application/matrix.policy.ts:13`

**Problem**: `DEFAULT_REAPPLY_COOLDOWN_DAYS = 90` and a literal `90` in `MatrixPolicy.toPrincipal`. Spec 0009 AC-7 and AGENTS.md say term values come from `settings` (`reapplyCooldownDays`); no such key exists in the seed.
**Why it matters**: Changing Q02 policy needs a deploy, and the two literals can drift.
**Suggested fix**: Seed `reapplyCooldownDays` in `settings`, have the loader read it via the settings public API (cached), and drop the literal in `MatrixPolicy`.

### 🟡 Transition table and "who may create" rule are duplicated outside the domain, `apps/server/src/modules/applications/application/applications.service.ts:57-80, 190-192, 245-247, 340-344, 404-407` + `access/application/matrix.policy.ts:38-40` + `http/applications.controller.ts:24-33`

**Problem**: `decideTransition` in the domain is the source of truth, but the service re-lists `fromStatuses` literals for the SQL guard and `needsInfo` never calls `decideTransition` at all. The domain allows `needs_info → needs_info` while the spec diagram only shows `submitted → needs_info`. `create` compares `principalBase !== "visitor"` as a raw string while `MatrixPolicy.canOpenApplication` (same rule) is now unused by the controller. Also, `latest.status === "approved"` blocks create regardless of whether a membership exists (spec says "approved без membership"), which is only correct until feature 10.
**Why it matters**: Two sources of truth for transitions and creation drift. The next feature touching membership will have to find and fix both.
**Suggested fix**: Derive `fromStatuses` from a domain helper (`allowedFrom(action)`), route `needsInfo` through `decideTransition`, and either use `canOpenApplication` in the service/controller or delete it. Decide and document whether repeated `needs_info` is allowed. Leave a `TODO(feature 10)` or a spec note on the approved/membership check.

### 🟡 `access` reads the `applications` table directly, duplicating the "latest application" query, `apps/server/src/modules/access/infra/principal.loader.ts:5, 38-46`

**Problem**: The loader imports `db/schema/applications.js` and runs its own `ORDER BY updated_at DESC, id DESC LIMIT 1`, the same query as `ApplicationStore.findLatestByUser`. AGENTS.md says modules read other modules' data through their public API.
**Why it matters**: Boundary smell and drift risk if the "latest" definition changes. It is read-only and spec 0004 designed the loader this way, so not blocking.
**Suggested fix**: Record this as an explicit exception in the dependency map (spec 0001) or expose a read-only `ApplicationsFacts` function from `applications/index.ts` that `access` consumes (taking care to avoid a module cycle).

### 🟡 No rate limiting on candidate and admin mutations; one audit row per PATCH, `apps/server/src/modules/applications/http/applications.controller.ts:23-70`

**Problem**: `POST /v1/applications`, `PATCH /me`, `submit`, `withdraw`, and the admin POSTs have no throttle. Every PATCH writes an `APPLICATION_UPDATE` audit row.
**Why it matters**: A logged-in visitor can flood `audit_logs` and `application_messages`-adjacent tables. AGENTS.md asks for rate limits on sensitive endpoints.
**Suggested fix**: Apply the project throttler to these routes (for example per-user). Consider auditing only status-changing actions or coalescing updates.

### 🟡 Admin approve/reject have no confirmation and share one reason box with the needs-info flow, `apps/admin/src/features/applications/ApplicationsPage.tsx:103-143`

**Problem**: One click on Approve/Reject is final (AC-4) and the reason is shown to the candidate and copied into the outbox payload, but the UI has no confirm step and the reason textarea is shared across both buttons. On a phone-width layout (A03 requirement) mis-taps are likely.
**Why it matters**: An irreversible decision with candidate-visible free text deserves a guard.
**Suggested fix**: Add a confirm dialog that restates the action and reason, and add a hint that the reason is visible to the candidate.

## Nits

- ⚪ `apps/server/src/modules/applications/application/applications.service.ts:157`, `updated!` non-null assertion; handle the `null` explicitly (it becomes reachable once the update is conditional).
- ⚪ `apps/admin/src/features/applications/ApplicationsPage.tsx:82, 192`, raw status codes (`detail.status`, `item.status`) are rendered instead of i18n labels; column header reuses `admin.invitesStatus`.
- ⚪ `apps/web/src/features/application/ApplicationFlow.tsx:257`, `m.createdAt` renders a raw ISO string; format it with the locale.
- ⚪ `apps/server/scripts/probe-applications.mjs`, untracked dev probe with a fallback bot token and direct DB writes; either gitignore it or move it under a clearly dev-only path and mention it in `verify.md`.
- ⚪ `docs/specs/0009-candidate-application/index.md`, AC-9/Value sourcing still say `findUnusedRedemptionForUser`; the code exposes `listRedemptionsForUser` (the build plan already says this). Update the spec.
- ⚪ `apps/server/src/modules/applications/application/applications.service.ts:80-88`, an unused redemption is accepted even if its invite was revoked afterward and has no age limit; confirm this is intended and note it in the spec.
- ⚪ `apps/server/src/modules/profiles/application/consents.service.ts:17-31`, "current version" ignores `published_at` (picks max version string) and loads the whole table; fine today, revisit when documents can be scheduled.

## Strengths

- RBAC is consistent: owner always comes from the session (no IDOR surface on `/me`), candidate writes require `applications.writeOwn`, and admin routes are double-gated (`adminSurface` + `applicationsReview`). Self-review is denied before any state change.
- Create ordering after the uncommitted fix is right: open application → 409, approved-awaiting-membership → 403, then base, then unused-redemption, backed by the partial unique index `applications_one_open_per_user_uidx` and a unique-violation → 409 fallback for concurrent creates.
- Status mutation, message, outbox row and audit write share one transaction, and audit metadata carries only ids/status/reason (no `candidateData` dump). Outbox payloads exclude `candidateData` and the needs_info message, as the spec requires.
- Candidate DTO hides `authorId`; the admin list returns only `fullName`; approved-without-membership stays `candidate` and approve writes no membership (verified live).
- Domain layer (`application-status.ts`, `candidate-data.ts`) is pure and unit-tested, and cross-module reads go through public module APIs (`InvitesService`, `ConsentsService`).

## Test coverage

`TESTS = configured`. Covered: pure transition table and `candidateData` validation (domain tests), principal precedence including cooldown, `create()` ordering with mocks (new), and a live happy path (create → 409 → consent_required → submit → approve → no membership → create 403). Not covered: submit/consent/completeness errors in the service, `needsInfo`/`decide` reason and self-review, withdraw → create requires a new invite, needs_info → patch → submit, admin list/cursor and filters, malformed cursor/id, parallel approve+approve and approve+withdraw (the store bug above would fail it), partial-draft PATCH from the client, web `ApplicationFlow` and admin `ApplicationsPage` (no component tests). Open `verify.md` items (race, self-review, cooldown, all UI/manual steps) should be run before merge.
