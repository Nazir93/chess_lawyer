# Review, feat/invites, 2026-11-27

**Reviewed by**: Claude Opus (fresh review pass, read-only; author on Composer)
**Scope**: about 35 files, feat/invites vs main (merge base `f9ddaf5`; all feature files are still untracked). Covers `apps/server/src/modules/invites/**`, `env.ts` (`INVITE_CODE_PEPPER`), `app.api.module.ts`, audit actions, `packages/contracts` invite schemas, `packages/i18n` invite strings, `apps/web/src/features/invites/**` + `features/auth/Bootstrap.tsx`, `apps/admin/src/features/invites/**` + `AdminShell.tsx`, spec 0008.
**Verdict**: Changes requested (0 Blockers, 6 Major) → **majors addressed** 2026-11-27 (start_param on existing session; strip/`sessionStorage` one-shot + idempotent redeem; scoped FailCounter; lazy status SQL filters; audit in txn; admin form reset)

## Summary

The change delivers S03/A05 end to end. Codes are 128-bit `base64url` and stored only as a peppered SHA-256. Redeem uses a conditional `UPDATE … WHERE used_count < max_uses RETURNING` plus the `(invite_id, user_id)` unique index in one transaction, which is the right concurrency story for AC-5. Admin routes are double-gated (`AdminClientPolicy` + `MatrixPolicy.invitesIssue`). The problems are in the flow around that core. On the client, the Mini App ignores `start_param` for anyone who already has a session. A PWA `?invite=` URL is re-submitted on every reload, and each re-submit counts as a BR03 failure. On the server, the BR03 counter shares Valkey keys with admin MFA, the `status` list filter disagrees with the lazily computed status, and audit rows are written outside the state-change transactions. The admin page also throws after every successful issue.

## Major

### 🟠 Mini App deep link is ignored when the user already has a session, `apps/web/src/features/auth/Bootstrap.tsx:67-73`

**Problem**: `boot()` calls `fetchMe()` first and, on success, routes with `pendingInvite.current`, which was computed from `window.location.search` only (line 53-55). `start_param` is only read from `auth.data.startParam` in the `authMiniApp` branch (line 92-94), which runs only when there is **no** valid `__Host-lcc_app` cookie. A visitor who has opened the Mini App before (the common case: they opened the bot, then an admin sent them the invite link) taps `t.me/<bot>?startapp=invite_<code>`, gets the welcome screen, and the code is silently dropped.
**Why it matters**: AC-7 ("Bootstrap читает `start_param` … и ведёт на S03") fails for returning users, which is the main path for named invites. The manual "Mini App start_param → S03 success" check in `verify.md` is still unticked and would only pass on a fresh webview.
**Suggested fix**: Add a platform helper in `src/platform/telegram` that reads the start param for **routing only**, for example parsing `start_param` out of the signed `initData` string or `tgWebAppStartParam`. That is fine because the server still verifies the code. Feed it into `pendingInvite` before `fetchMe`. Alternatively, always POST initData when it is present so the server echoes `startParam`. Add a Bootstrap test for "session exists + start_param present → invite screen".

### 🟠 Auto-resubmit of an already-redeemed code burns the BR03 counter and shows an error instead of success, `apps/web/src/features/auth/Bootstrap.tsx:53-55, 261-277` + `apps/server/src/modules/invites/application/invites.service.ts:195-200, 231-233`

**Problem**: The PWA `?invite=<code>` query is never removed from the URL, and redemption does not change `me.base` (it stays `visitor` until feature 9). So every reload or reopen of `app…/?invite=X` auto-submits the same code. The server answers `invite_already_redeemed` and calls `bumpFail` on that path, both in the pre-check (line 195-196) and the unique-conflict path (line 232). After `BR03.maxFails` reloads, the user **and their IP** are locked with `rate_limited` for `windowHours`. Next, the user who just redeemed successfully sees "already redeemed" instead of the success/CTA screen. Finally, the secret code stays in browser history.
**Why it matters**: Legitimate invitees lock themselves (and, through the IP key, everyone behind the same mobile CGNAT/office NAT; see next finding) out of redeeming. It also makes support harder ("I was told my invite is used").
**Suggested fix**: Client: after reading `?invite=`, strip it with `history.replaceState`, and auto-submit at most once per code (for example remember it in `sessionStorage`). Server: treat "same user already redeemed this invite" as idempotent success (return the same `{ inviteId, kind, next }`, which is what AC-3 idempotency suggests), or at least do not count it as a BR03 failure. A failure counter exists to stop guessing, and this user is not guessing.

### 🟠 BR03 counter keys are shared with admin MFA, `apps/server/src/modules/invites/application/invites.service.ts:223, 275-310` + `apps/server/src/modules/access/infra/fail-counter.store.ts:34-37, 53-56, 70-74`

**Problem**: `FailCounterStore` always uses `rl:fail:user:<id>` / `rl:fail:ip:<ip>`, and both `InvitesService` and `AdminAuthService` (`admin-auth.service.ts:286, 378, 445-463`) use it with no flow namespace. Consequences:

- 5 wrong or repeated invite codes from one IP block `/v1/auth/admin/mfa/*` for every admin on that IP, and the reverse also holds. Russian mobile carriers use CGNAT heavily, so the IP bucket is shared by unrelated Telegram users.
- A successful invite redeem calls `reset({ userKey, ip })`, which **deletes the IP counter that protects admin MFA** on that IP. Admin MFA success likewise wipes invite-guessing progress for the IP.
  **Why it matters**: Lockouts in one feature cause outages in another, and the brute-force budget of each flow can be reset by succeeding in the other.
  **Suggested fix**: Add a required `scope` (for example `"invite_redeem"` / `"admin_mfa"`) to `isBlocked` / `recordFailure` / `reset` and include it in the key (`rl:fail:<scope>:ip:<ip>`). On invite success, consider resetting only the user key, not the IP key. Add a store test asserting the keys are namespaced.

### 🟠 `status` list filter queries the stored column, but `expired` is only computed on read, `apps/server/src/modules/invites/infra/invite.store.ts:74` + `application/invites.service.ts:102-127`

**Problem**: Nothing ever writes `status = 'expired'` (expiry is lazy, as the spec chose). `GET /v1/admin/invites?status=expired` therefore always returns an empty list. `?status=active` returns rows whose `expiresAt` has passed, which `toPublic` then labels `expired`. So the "active" filter shows expired rows and the "expired" filter shows nothing.
**Why it matters**: AC-2 promises filtering by status, and both the `active` and `expired` filters are wrong. Any future "active invites" count or report built on this will be wrong too.
**Suggested fix**: Translate the effective status into SQL: `active` → `status='active' AND expires_at > now()`, `expired` → `status='active' AND expires_at <= now()` (or `status='expired'`), and leave the others unchanged. Add a store/live test with an expired row for both filters.

### 🟠 Audit rows are written outside the state-change transaction, `apps/server/src/modules/invites/application/invites.service.ts:80-86, 130-150, 203-223` + `infra/invite.store.ts:122-177`

**Problem**: `redeemAtomic` commits its own transaction, and only afterwards does the service call `audit.write` on the default executor. `revoke` and `issue` do the same. `AuditWriter.write` explicitly accepts a tx executor ("Prefer calling inside `db.transaction` with the tx as `executor`"). If the audit insert fails or the process dies between the two writes, the redemption or revoke is persisted with no `INVITE_*` row. On redeem, the client also gets a 500 for a successful redemption, and its retry then hits `invite_already_redeemed` + `bumpFail`.
**Why it matters**: AGENTS.md says "критические действия пишутся в аудит". This makes the audit trail best-effort for exactly the actions AC-8 requires.
**Suggested fix**: Have the store accept an `onCommitted(tx, result)` callback, or move the transaction boundary to the service, so that `audit.write(..., tx)` runs inside the same transaction for redeem, revoke and issue.

### 🟠 Admin issue form throws after every successful issue, `apps/admin/src/features/invites/InvitesPage.tsx:47`

**Problem**: `e.currentTarget.reset()` runs after two `await`s. React sets the synthetic event's `currentTarget` to `null` once dispatch finishes, so this line throws `TypeError: Cannot read properties of null`. The rejection is unhandled (`onSubmit` is passed directly), so `await refresh()` on line 48 never runs. The form is not cleared, and the newly issued invite does not appear in the list until a manual reload.
**Why it matters**: A05's main flow (issue → see it in the list → revoke) is visibly broken on every use, and the error goes to the console as an unhandled rejection.
**Suggested fix**: Capture `const formEl = e.currentTarget;` before the first `await` and call `formEl.reset()`. Wrap the handler body in `try/finally` so `busy` is always cleared.

## Minor

### 🟡 `invite_forbidden` is never emitted, and the restricted/non-visitor path is untested, `apps/server/src/modules/invites/http/redeem.controller.ts:36`

AC-4 lists `invite_forbidden` (not visitor / restricted). `@Can(MatrixPolicy, "invitesActivate")` produces Nest's default 403 body with no `code`. `messageForInviteCode` therefore falls through to the generic error (it maps `invite_forbidden`/`forbidden`, and neither is ever sent). The spec's critical scenario "Restricted visitor cannot redeem" has no test. Impact is low today because Bootstrap only routes `visitor` to S03. Map the 403 for this route to `{ code: "invite_forbidden" }` (a policy-failure filter or an explicit check), and add a live test with a restricted visitor and with a candidate.

### 🟡 Invite domain errors return 401, and the same code has two statuses, `apps/server/src/modules/invites/application/invites.service.ts:178, 197, 210, 233`

`invite_invalid/expired/revoked/exhausted/already_redeemed` are thrown as `UnauthorizedException` (401), but the caller **is** authenticated. 401 conventionally means "re-authenticate", and a future shared fetch wrapper that redirects to login on 401 would hijack these. `invite_already_redeemed` is 401 from the pre-check but 409 from the unique-conflict path. Use 400/404/409/410 (or 422) consistently and update the live tests that assert 401.

### 🟡 Pagination: `nextCursor` is never null for a non-empty page, and ties on `createdAt` are skipped, `apps/server/src/modules/invites/application/invites.service.ts:124-126` + `infra/invite.store.ts:76-83`

`nextCursor` is set whenever `rows.length > 0`, unlike `audit.controller.ts:54-57`, which uses `rows.length === limit`. A client that follows it always makes one extra empty request. The cursor is `createdAt` alone with `lt`, so rows sharing a millisecond at a page boundary are lost. Use `(createdAt, id)` as the cursor (UUID v7 ids are already time-ordered, so `id` alone would work) and emit `nextCursor` only on a full page.

### 🟡 `:id` is not validated as a UUID, `apps/server/src/modules/invites/http/admin-invites.controller.ts:74, 81`

`POST /v1/admin/invites/not-a-uuid/revoke` reaches Postgres with a `uuid` column, which raises `22P02` and returns a 500 instead of a 400/404. Parse `id` with `z.string().uuid()` (or `ParseUUIDPipe`) and return `invite_not_found`.

### 🟡 BR02 group cap is hard-coded as 20 in the contract and the admin UI, `packages/contracts/src/index.ts:162` + `apps/admin/src/features/invites/InvitesPage.tsx:101-103`

`maxUses: z.number().int().positive().max(20)` and `max={20} defaultValue={20}` duplicate `BR02.groupMaxUses`. If `settings` raises BR02, the contract rejects valid requests with `invite_invalid_body`. If it lowers BR02, the service silently clamps (line 56-59), so the admin gets fewer uses than requested without being told. AGENTS.md: BR values live in `settings`, not in code. Drop the `.max(20)` (the service already clamps), or return 400 when the requested value exceeds BR02. Expose the BR02 cap to the admin UI.

### 🟡 A visitor can redeem any number of invites, `apps/server/src/modules/access/domain/policies.ts:81-82` (consumed by `redeem.controller.ts:36`)

`invites.activate` is `base === "visitor"`, and redemption does not change the base. One user can therefore consume a slot on every group invite whose code they obtain, and also any leaked named invite. This is probably acceptable until feature 9, but it should be a recorded decision ("one redemption per user" vs "any"), and it is cheap to reject with `invite_already_redeemed`-style semantics if the product wants one.

### 🟡 Admin A05 does not surface the redemption journal, filters or pagination, and revoke has no confirmation, `apps/admin/src/features/invites/InvitesPage.tsx:14-21, 51-59, 198-201`

`listRedemptions` in `api.ts` is unused, `nextCursor` is ignored (only the first 50 invites are ever visible), the status/kind filters from AC-2 are not exposed, and "Revoke" fires immediately on click for an irreversible action. AC-7 only requires form + list + revoke + copy, so these are follow-ups, but the journal and confirmation are cheap and expected by operators.

### 🟡 `clientIp` copied from admin-auth, `apps/server/src/modules/invites/http/redeem.controller.ts:15-28`

This is a third copy of the X-Forwarded-For parsing (after `admin-auth.controller.ts:54-61` and the throttler tracker in `app.api.module.ts:37-45`). It trusts the first XFF entry, which is only safe if Caddy overwrites client-supplied XFF. Move it into one shared http helper (for example in `access` or `infra`) so the trust assumption lives in one place.

## Nits

- ⚪ `apps/server/src/modules/invites/domain/invite-code.ts:16-35`: `inviteCodesEqual` and `parseInviteStartParam` are exported and tested but unused in production code (lookup is by hash index, and web has its own parser). Remove them, or move the start-param parser to `packages/contracts` so web and server share one definition.
- ⚪ `apps/server/src/modules/invites/domain/invite-status.ts:43, 67`: `willExhaust` is computed but no caller reads it.
- ⚪ `apps/admin/src/features/invites/api.ts:38, 70, 95, 120`: setting `Origin` on `fetch` is a no-op (it is a forbidden header; the browser sets it itself).
- ⚪ `apps/admin/src/features/invites/InvitesPage.tsx:66-68`: a clipboard failure is swallowed silently. Show the "select and copy" fallback or an error.
- ⚪ `apps/server/src/modules/invites/application/invites.service.ts:51-52, 275, 294`: BR01/02/03 are cast with `as` and not parsed. A malformed settings row yields `NaN` dates or caps. Parse with a small Zod schema, or have `SettingsService` expose typed getters.

## Strengths

- Clean concurrency core: the conditional increment with `used_count < max_uses`, the `status='active'` guard (which also closes the revoke race), the DB `CHECK (used_count <= max_uses)` and the unique `(invite_id, user_id)` index all sit in one transaction. The live test fires two parallel redemptions on a `maxUses=1` invite.
- Code handling matches the spec: 16 random bytes, `base64url` (Telegram `startapp`-safe), peppered hash at rest, plaintext returned once, and the pepper required by env validation in staging/production. The live test asserts the stored hash equals `sha256(code:pepper)`.
- Layering is respected: pure `domain` (status/decision), `infra` store, service orchestration, and thin controllers. The client uses `@lcc/contracts` types and i18n keys only, and invite error codes map to Russian strings.

## Test coverage

Covered:

- Domain status/decision and code hashing (unit).
- Service: issue named/group cap, redeem success/invalid/expired/conflict/locked, revoke + audit (unit, with mocks).
- Live HTTP: issue → redeem → second redeem rejected, revoke → `invite_revoked`, concurrent last slot, 5 wrong codes → 429, app cookie cannot issue, hash at rest.
- Web `parse.ts` unit tests.

Not covered:

- List filters (`status`, `kind`, `cursor`). This would have caught the `expired` filter bug.
- `revoke` 404/409 branches and `listRedemptions`.
- Restricted visitor / candidate / member → 403 `invite_forbidden` (a spec critical scenario).
- Fail-counter key isolation from admin MFA.
- `invite_already_redeemed` not counting toward BR03 (once decided).
- Bootstrap routing: session already present + `start_param`, and `?invite=` stripping or one-shot submit.
- `InviteRedeemScreen` states.
- Admin `InvitesPage` issue → list refresh. This would have caught the `currentTarget` crash.
- The service unit tests mock the store, so `redeemAtomic`'s exhaust transition is only exercised by the live suite (which runs only with `DATABASE_URL` + `VALKEY_URL`).
