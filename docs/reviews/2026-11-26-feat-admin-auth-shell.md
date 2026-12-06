# Review, feat/admin-auth-shell, 2026-11-26

**Reviewed by**: Claude Sonnet 5.5 (fresh review pass, read-only)
**Scope**: spec 0007 surface (AC-1..AC-8), uncommitted on feat/admin-auth-shell: `apps/server/src/modules/auth/**` (admin service/controller, totp/backup/crypto, dual cookie, `SessionAuthProvider`), `modules/admin/**`, `access/domain/principal.ts` + `AdminClientPolicy`, `apps/admin/src/**`, `packages/contracts`, `packages/i18n` admin strings
**Verdict**: Changes requested (0 Critical, 7 Major)

## Summary

The change delivers the happy path of A01: Telegram Login → TOTP enrol/verify → `__Host-lcc_admin` (Strict) → shell. The primitives are sound: AES-256-GCM with a random IV, `timingSafeEqual` on backup hashes, SHA-256 base64url session hashing that matches `@nestjs/authentication`, tokens kept only in React state, no secrets in the client bundle. The weak spots are in what sits **around** those primitives. The BR06 idle timeout is dead code. `/v1/admin/*` is guarded by "client === admin" only (no role, no MFA marker). The shared `trustedOrigins` lets the app origin write to the admin API. First-time MFA enrolment is protected only by a 24 h replayable Telegram payload. `pnpm depcruise` is red (AC-8 requires green). The tests do not exercise idle, absolute, lockout, backup-code or logout paths, yet `verify.md` ticks them.

## Major

### 🟠 BR06 idle timeout never fires, and BR06 values are not read at validation, `apps/server/src/modules/auth/infra/session-auth.provider.ts:70-83, 111-118` + `postgres-session.store.ts:39`

**Problem**: Two independent defects make AC-7's idle rule ineffective.

1. `SessionService.validate()` runs first and, when `now - lastActiveAt >= touchInterval (1m)`, writes the touch **and mutates `record.lastActiveAt = now`** (`session.service.js` `touch()`). `adminIdleOk(session)` is then evaluated on that already-refreshed record, so `now < last + idle` is always true. Nest's own `idleTtl` is `30d` in `auth.module.ts:40`, so nothing else enforces idleness.
2. `getSession`/`listUserSessions` return `metadata: { client, rowId }` only. The `idleMinutes`/`absoluteHours` written at `admin-auth.service.ts:321-324` are never persisted, so `adminIdleOk` always falls back to the literal `30`. BR06 from `settings` is not consulted (spec: "значения BR в `settings`, не в коде").

Absolute lifetime is also applied by a post-hoc `UPDATE auth_sessions SET expires_at` (`admin-auth.service.ts:329-332`) after `sessions.create` has already inserted a 30 d row. If that update fails the admin session lives 30 d with no working idle limit.
**Why it matters**: A stolen or forgotten admin cookie is valid until the 8 h absolute limit (if the update succeeded) regardless of inactivity; changing BR06 in `settings` has no effect on idle.
**Suggested fix**: Decide idle **before** touching: read `session.lastActiveAt` from the store row (or implement the check in `PostgresSessionStore.getSession` / a dedicated admin validate that does not call the sliding `validate`). Read `settings.getBusinessRule("BR06")` at validation (cache briefly) or persist `idle_minutes` on the row; create the session with the right `expiresAt` in one write (per-client TTL in `createSession`, or a store method taking `expiresAt`). Add a test with a fake clock (see Test coverage).

### 🟠 Admin guard checks only `client === "admin"`: no role re-check, no MFA marker, dev issuer can mint admin sessions, `apps/server/src/modules/access/application/admin-client.policy.ts:12` + `dev-session.controller.ts:22`

**Problem**: AC-4 says "`client === "admin"` and MFA verified (no pending)". `AdminClientPolicy.adminSurface` is `!!user && user.client === "admin"`. It does not check `principalIsAdmin`, and `mfa` is never persisted (`getSession` returns no `mfa`, so `session.mfa` is always `undefined` in `authenticate`). Consequences:

- An admin whose role row is removed (or who is `blocked` is handled, but demotion is not) keeps `GET /v1/admin/session` and every future admin route until the cookie expires (and, per the idle bug, longer).
- `verifyMfa` issues the session without re-loading the principal; the role can change during the 10 min `mfaToken` window.
- `POST /v1/dev/sessions` (Public, no auth) accepts `client: "admin"` and calls `signIn` with no role and no MFA. It is only blocked for `APP_ENV=production` (`env.ts`), while AGENTS requires staging to behave like production. The returned token is a valid admin-client session; the browser cookie is named `__Host-lcc_app`, but the same token pasted into `__Host-lcc_admin` passes `preferAdmin` and `AdminClientPolicy`.
  **Why it matters**: Server-side RBAC is the stated security boundary; the admin surface currently has a single, weak predicate.
  **Suggested fix**: Make the policy `client === "admin" && principalIsAdmin(user.principal)` (principal is already on `AuthUser`). Persist an `mfa_verified_at` (or reuse `mfa`) on the admin session row and require it in the provider. Re-check role in `verifyMfa` before `sessions.create`. Remove `"admin"` from the dev issuer enum and refuse the issuer when `APP_ENV !== "local"`.

### 🟠 `trustedOrigins` is shared by both cookies: the app origin may write to `/v1/admin/*` with the Strict cookie, `apps/server/src/modules/auth/auth.module.ts:39` + `session-auth.provider.ts:40-48`

**Problem**: `trustedOrigins: [ADMIN_ORIGIN, APP_ORIGIN]` feeds `isCrossOriginWrite`, which `SessionAuthProvider` applies to every route. `SameSite=Strict` only blocks **cross-site**; `app.<domain>` and `admin.<domain>` are same-site, so the browser attaches `__Host-lcc_admin` to a request issued from a page on the app origin, and the trusted-origins list then tells the server that write is fine. Path-based `preferAdmin` (`/v1/admin`) selects the admin cookie regardless of Origin.
**Why it matters**: The Mini App/PWA is the larger surface (Telegram SDK, member content). Any XSS there can perform state-changing admin calls as a signed-in admin (blind writes need no CORS). Strict was meant to be the isolation boundary and it is not one against a sibling subdomain.
**Suggested fix**: Per-cookie origin policy. For paths under `/v1/admin` and `/v1/auth/admin` the only trusted origin is `ADMIN_ORIGIN`; for the app cookie trust only `APP_ORIGIN`. Implement it in `SessionAuthProvider` (do not call the shared `isCrossOriginWrite` with the union) and add tests: POST `/v1/admin/*` with `Origin: APP_ORIGIN` + admin cookie → 401; POST app route with `Origin: ADMIN_ORIGIN` + app cookie → 401. Also require `Sec-Fetch-Site` same-origin for admin writes when present.

### 🟠 First-time MFA enrolment is protected only by a replayable first factor (24 h payload, no replay store), `apps/server/src/modules/auth/application/admin-auth.service.ts:89-148`

**Problem**: `loginTelegram` verifies the Login Widget hash with `BR04.maxAgeHours = 24` and, unlike the Mini App/PWA paths, does **not** use `InitDataReplayStore`. For an admin without an `admin_mfa` row, the response is an `enrollmentToken`; `setup/start` then returns the TOTP secret to whoever holds it. A leaked Login payload (logs, proxy, browser extension) therefore lets an attacker enrol **their** authenticator on the victim admin's account and complete sign-in within a day. The `SUPERADMIN_TELEGRAM_IDS` bootstrap (spec user story 3) is exactly this unenrolled state.
**Why it matters**: 2FA is meant to survive first-factor compromise; during enrolment it does not.
**Suggested fix**: For admin login use a short window (for example ≤ 5 min, a new BR or constant owned by `settings`) and single-use replay protection keyed on `hash` (reuse the replay store with kind `admin-tglogin`). Consider requiring that enrolment be unlocked out of band (superadmin-issued enrol invite, or a one-time bootstrap code from env for the first superadmin). Record the choice in the spec ("Assumed" otherwise).

### 🟠 BR03 IP counter and throttler key are client-spoofable (`X-Forwarded-For` leftmost), `apps/server/src/modules/auth/http/admin-auth.controller.ts:54-61` and `app.api.module.ts:36-44`

**Problem**: `clientIp()` takes the **first** XFF entry. With `trust proxy 1` behind Caddy the proxy appends the real peer to the right; the leftmost value is whatever the client sent. An attacker rotates `X-Forwarded-For` to dodge the per-IP half of the fail counter and the global throttler, or poisons another person's IP bucket to lock them out (429 on `login`/`verify`).
**Why it matters**: AC-5 "fail-counter on login and verify" is half-defeated; the per-user key still limits TOTP guessing once a `userId` is known, but the IP key is the only guard on the pre-identification step and on enrolment guessing before a user key exists.
**Suggested fix**: Use `req.ip` (Express/Node adapter with `trust proxy` configured) or the last XFF hop; delete the duplicated header parsing in the controller and share one helper with `ThrottlerModule`. Add a unit test that a spoofed leading entry does not change the key.

### 🟠 `pnpm depcruise` fails: `admin` module deep-imports `auth` internals (AC-8, spec 0001 AC-4), `apps/server/src/modules/admin/http/session.controller.ts:8`

**Problem**: `import { AdminAuthService } from "../../auth/application/admin-auth.service.js"` violates `modules-only-via-index`. Running `pnpm depcruise` reports `1 dependency violations (1 errors)`. `auth/index.ts` exports only `AuthModule`. AC-8 explicitly requires "typecheck/depcruise green", and `verify.md` lists typecheck but silently omits depcruise.
**Why it matters**: CI fails on the boundary rule that this project treats as a quality gate.
**Suggested fix**: Export the public provider from `auth/index.ts` (`export { AdminAuthService } from "./application/admin-auth.service.js"`) and import it through the index, or better move the `GET /v1/admin/session` probe to a small `AdminSessionService` in `admin/application` that depends on the access module's `PrincipalLoader` only (the probe needs nothing from auth). Re-run depcruise and tick it in `verify.md`.

### 🟠 Tests and `verify.md` overstate coverage; BR06, lockout, backup code, logout are untested, `apps/server/src/modules/auth/application/admin-auth.live.test.ts` + `docs/specs/0007-admin-auth-shell/verify.md:3-9`

**Problem**: `verify.md` ticks "Enroll → verify → `__Host-lcc_admin` Strict + **BR06 Max-Age**" and "Wrong TOTP → fail-counter". The live test asserts only the cookie name and `SameSite=Strict`; there is no `Max-Age` assertion, no idle/absolute test, no lockout (429) test, no backup-code single-use test through HTTP, no logout test (hash/`discard`, audit row, cookie cleared), no assertion of the four audit actions. "Wrong TOTP increments" only checks a single 401. `AdminClientPolicy`, `SessionAuthProvider` host/cookie selection and `isAdminRequestHost`/`isAdminOrigin` have no unit tests; `apps/admin` has none (`"test": "echo ok"`, `"lint": "echo ok"`). Both of the first two Major defects above would have been caught by a fake-clock idle test.
**Why it matters**: The spec marks every build step `[x]` and AC-8 as met on thin evidence.
**Suggested fix**: Add, test first: (a) provider tests with a stubbed `SessionService`/clock for idle, absolute, wrong cookie, app cookie on admin route, cross-origin write; (b) service tests with faked stores for backup-code single-use, lockout at `BR03.maxFails` returning 429 and the audit rows; (c) a live assertion of `Max-Age ≈ 8 h` and logout revoking the row. Uncheck unproven items in `verify.md` until then.

## Minor

### 🟡 Lockout-causing failure and lockouts are not audited, `admin-auth.service.ts:300-303` and `:207-213`

**Problem**: `await this.bumpFail(...)` runs **before** `audit.write(ADMIN_MFA_FAIL)`; `bumpFail` throws `429` when the counter trips, so the failure that triggers lockout (the most security-relevant one) is never written. Invalid enrollment/MFA tokens, `login_invalid`, `admin_forbidden`, and the lockout itself produce no audit row. `ADMIN_SIGN_IN`/`OUT` carry no IP or user agent. The implicit `superadmin` grant in `ensureSuperadmin` (`:466-500`) inserts a role row with no audit entry.
**Suggested fix**: Write the audit row first (or in `finally`), add `ADMIN_LOCKOUT` and `ADMIN_LOGIN_DENIED`, include hashed/truncated IP and user agent in metadata, audit role grants from the env bootstrap.

### 🟡 TOTP code replay and non-atomic one-time consumption, `admin-auth.service.ts:256-315`, `admin-token.store.ts:43-50`

**Problem**: A valid TOTP is accepted again for the rest of its ±30 s window (no "last used step" stored). Backup codes are read-modify-write on a JSON column: two concurrent requests with the same code both pass `consumeBackupCode`. `AdminTokenStore.consume` is `GET` then `DEL`; two parallel `verify` calls can both mint a session (the `(user, client)` unique index leaves only one alive, so impact is low).
**Suggested fix**: Store `last_totp_step` and reject `<=`; consume backup codes with a single `UPDATE ... WHERE backup_codes_hash = $old RETURNING` (compare-and-set); use `GETDEL` for tokens.

### 🟡 MFA key handling: reused as pepper, zero key in `.env.example`, no boot validation or rotation, `admin-auth.service.ts:402-409`, `mfa-crypto.ts`, `.env.example:28`

**Problem**: `MFA_ENCRYPTION_KEY` doubles as the backup-code pepper (key reuse) with a dead `|| "pepper"` fallback. `.env.example` ships a 32-byte all-zero key (`AAAA…=`) that works as-is. `env.ts` only checks "non-empty" in staging/production, so a malformed key fails at first admin login with a raw `Error` (HTTP 500), as does a wrong key at `decryptSecret` (GCM auth failure). Ciphertext has no key id, so rotation invalidates every enrolment; no AAD binds the ciphertext to `user_id`. Backup codes are 40 bits (`randomBytes(5)`) under a fast SHA-256.
**Suggested fix**: Separate `MFA_BACKUP_PEPPER`; validate key length in `envSchema` (fail at boot) and reject the all-zero value outside `local`; prefix ciphertext with a key version byte and pass `userId` as AAD; map decrypt failure to 503; lengthen codes to ≥ 64 bits or use argon2id/scrypt as the spec allows.

### 🟡 `__Host-lcc_admin` `Secure` flag depends on an env default that is `false`, `admin-auth.service.ts:335-341, 367` + `env.ts:32`

**Problem**: `boolFromEnv` yields `false` when `SESSION_COOKIE_SECURE` is unset, so `secure !== false` is `false` and the admin cookie is emitted without `Secure`, while the app cookie is hard-coded `secure: true` in `auth.module.ts`. A `__Host-` cookie without `Secure` is rejected by browsers (admin sign-in silently fails), and the intent of "always Secure" is lost.
**Suggested fix**: Always `Secure` for `__Host-` cookies (drop the flag for admin) or default the env to `true`.

### 🟡 Cookie selection is a heuristic of three OR'd signals, `session-auth.provider.ts:57-62` + `admin-cookie.ts:80-125`

**Problem**: `preferAdmin = path || host || origin/referer`. `isAdminRequestHost` compares hostnames ignoring port and returns true for `host === hostname(ADMIN_ORIGIN)`: with `ADMIN_ORIGIN=http://localhost:5174` and the API reached directly at `localhost:3001`, **every** request (including Mini App/PWA) ignores the app cookie. Origin/Referer on non-admin paths (`GET /v1/me` from the admin SPA) resolves to the admin session for member routes. The live test passes only because it calls `127.0.0.1`.
**Suggested fix**: Decide by route prefix only: `/v1/admin` + `/v1/auth/admin` → admin cookie, everything else → app cookie. Drop host/Origin heuristics (they add no security and break shared-hostname setups).

### 🟡 Admin login upserts the user and `lastLoginAt` before the role check, `admin-auth.service.ts:120-141, 436-465`

**Problem**: Any Telegram identity that hits the admin endpoint gets a `users` row (and username stored) before `admin_forbidden`. Also a select-then-insert race on `telegram_id` (500 on unique violation) and `ensureSuperadmin` duplicated from `miniapp-auth.service.ts:283`.
**Why it matters**: 152-ФЗ minimisation and row spam from an endpoint that should be staff-only.
**Suggested fix**: Look up the user by `telegram_id` read-only first; for unknown ids 403 without writing. Single `insert ... onConflictDoUpdate`; extract bootstrap into one shared function in `access` or `auth/domain`.

### 🟡 Staff roles survive suspended/terminated membership, `apps/server/src/modules/access/domain/principal.ts:152-171` + `principal.test.ts`

**Problem**: `withStaffRoles` re-attaches global `admin`/`superadmin` to `restricted_visitor` and every non-blocked base. This matches 0007 ("admin without membership") but also means a **terminated** or **suspended** member who still holds an admin row keeps admin power, and the same roles now flow into Mini App/PWA principals (`events.readCalendar`, `profiles.readCatalog`, … are `isAdmin` grants). TZ 3.3 transitions do not say that termination preserves roles.
**Suggested fix**: Raise with `/architect`: either revoke staff roles on termination (membership module, audited) or document the exception in spec 0004/0007 and add a test that names the intended result for each base.

### 🟡 Contracts: request bodies duplicated in the controller, no bounds, responses not parsed, `admin-auth.controller.ts:15-41` + `packages/contracts/src/index.ts:110-146`

**Problem**: `loginBodySchema`, `enrollmentBodySchema`, `confirmBodySchema`, `verifyBodySchema` are local copies; `TelegramLoginBodySchema` exists in contracts with no `.max()` on `hash`/`username`/`photo_url`, and tokens have no length cap. Admin request bodies are absent from contracts, so `contracts:openapi` does not describe them. The SPA casts `res.json() as AdminLoginChallenge` instead of `.parse`.
**Suggested fix**: Move request schemas into `packages/contracts` (with `.max()`), import them in the controller, and parse responses in `apps/admin/src/features/auth/api.ts`.

### 🟡 Admin shell has no CSP/frame-ancestors, loads a third-party script, requests `write` access, `apps/admin/nginx.conf`, `apps/admin/src/features/auth/telegram-login.ts:31-41`

**Problem**: The admin nginx sets only `X-Robots-Tag`; the CSP snippet in `infra/caddy/` covers `app.` only. `telegram-widget.js` executes with full admin-origin privileges, and `data-request-access="write"` asks users for message permission the admin flow does not need. No `Cache-Control: no-store` on the SPA/auth responses that carry the TOTP secret and backup codes.
**Suggested fix**: Add an admin CSP (`script-src 'self' https://telegram.org; frame-src https://oauth.telegram.org; frame-ancestors 'none'`), `Referrer-Policy`, `X-Content-Type-Options`; remove `data-request-access`; set `no-store` on `/v1/auth/admin/*`. Becomes Major once feature 8+ adds admin mutations.

### 🟡 Admin SPA flow gaps, `apps/admin/src/features/auth/AdminGate.tsx:100-130, 190-198` + `telegram-login.ts:29`

**Problem**: (a) 429 lockout, `mfa_token_invalid` and `enrollment_invalid` all render the generic "Неверный код"; an expired `mfaToken` (10 min, easy to hit on the backup-codes screen) leaves the user in the challenge state with no way back to login. (b) `Telegram Login is not configured` and `—` are hard-coded outside `packages/i18n`. (c) `mfaEnrollBody` promises a QR, but only the `otpauth://` text is rendered. (d) `signOut` ignores a failed logout and shows the login screen while the cookie may still be live. (e) No handling of session expiry after `ready`.
**Suggested fix**: Map `rate_limited`/`mfa_token_invalid`/`enrollment_invalid` to dedicated i18n strings and return to `login`; render a QR from `otpauthUrl` (local lib, no external service); show an error if logout fails; add strings to `packages/i18n`.

### 🟡 Admin stack is not runnable through the documented dev flow, `apps/admin/nginx.conf`, `infra/compose/compose.local.yml:97-104`

**Problem**: The admin nginx has no `/v1` proxy and the image is built without `VITE_*`; `API_BASE` is empty, so `pnpm dev:up` serves `index.html` for `/v1/admin/session` (the SPA then treats the response as a network failure). The api service environment (verify the first 40 lines) has no `MFA_ENCRYPTION_KEY`, `TELEGRAM_BOT_TOKEN`, `ADMIN_ORIGIN`, `SUPERADMIN_TELEGRAM_IDS`.
**Suggested fix**: Add a `location /v1/` proxy to the API in the admin nginx (or document that Caddy fronts both), and pass the required env in compose. Manual items in `verify.md` stay unchecked until this runs.

### 🟡 Live test is destructive and order dependent, `admin-auth.live.test.ts:49-72`

**Problem**: It runs `DELETE FROM admin_mfa` and inserts users/roles into whatever `DATABASE_URL` is set, without a guard (`APP_ENV`/db name). Test 3 relies on state from test 2 and leaves a fail-counter entry in Valkey for the fixed `9_003_001` user.
**Suggested fix**: Refuse to run unless the db name ends in `_test`; make each test self-contained; reset `rl:fail:*` keys in `afterEach`.

## Nits

- ⚪ `session-auth.provider.ts:92`, `mfa: session.mfa` is always `undefined` because the store never returns it; either persist it (see Major 2) or drop the field.
- ⚪ `admin-auth.service.ts:408`, the `|| "pepper"` literal is dead code and dangerous if the call order ever changes.
- ⚪ `admin-token.store.ts`, `peek` is an alias for `get`; the pending TOTP secret is stored in Valkey in plaintext for 10 min (acceptable, say so in the spec).
- ⚪ `admin-cookie.ts:64-78`, `readNamedCookie` reimplements Nest's `readCookie`.
- ⚪ `admin-role.ts` and `AdminClientPolicy` comment cites spec 0004 AC-3; reference 0007 AC-4.
- ⚪ `totp.ts:generateTotpCode` and `signTelegramLoginForTests` live in production modules for tests only; move to a test util.
- ⚪ `AdminShell.tsx:48`, shows the first 8 chars of `userId` in the UI; unnecessary exposure.
- ⚪ `fail-counter.store.ts:85` (existing), `INCR` then `EXPIRE` is not atomic (key without TTL if the process dies in between); `reset` after success also clears the shared IP counter for other accounts on that IP.

## Strengths

- TOTP secret is stored with AES-256-GCM, random 12-byte IV per encryption, auth tag verified on decrypt; backup codes are stored only as hashes and compared with `timingSafeEqual`, with a length guard.
- `sha256Token` in `admin-auth.service.ts` matches `@nestjs/authentication`'s `sha256` (base64url, `utils/crypto.util.js`), and `issued.session.id` is used for the `UPDATE`; `logout` discards the correct row.
- Dual-cookie separation at the storage layer is real: separate cookie names, `client` column with a unique `(user_id, client)` index, so an admin login cannot revoke a Mini App/PWA session and vice versa.
- `admin_forbidden` does not burn the BR03 budget; `admin_mfa` has a unique `user_id` index; `setupConfirm` re-checks existing enrolment; `AdminTokenStore` maps Valkey failures to 503.
- Admin SPA keeps `enrollmentToken`, `mfaToken`, secret and backup codes only in component state (no `localStorage`/`sessionStorage`), uses `credentials: "include"`, ships `noindex` (meta + header), and the client bundle contains only the public bot username and API URL.
- Audit entries carry action codes and entity ids but no secrets or codes.

## Test coverage

Covered: TOTP generate/verify, backup-code generate/hash/consume, AES-GCM round trip (`domain/*.test.ts`); principal precedence incl. staff roles without membership; live HTTP: non-admin → 403, enrol → verify → cookie name + Strict → `/v1/admin/session` 200, app cookie → 401/403, one wrong TOTP → 401 `mfa_invalid`.

Not covered: BR06 idle and absolute (and `Max-Age`), `SessionAuthProvider` cookie selection and cross-origin writes, `AdminClientPolicy` with a demoted admin, lockout 429, backup code through HTTP and its single-use, `mfa_token_invalid` / `enrollment_invalid` / `mfa_already_enrolled`, logout (row revoked, cookie cleared, audit), the four audit actions, dev issuer with `client=admin`, XFF spoofing, `apps/admin` components (no test runner, `lint` is `echo ok`). `pnpm depcruise` is currently red.
