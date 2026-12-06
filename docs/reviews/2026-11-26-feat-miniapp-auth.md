# Review, feat/miniapp-auth, 2026-11-26

**Reviewed by**: Claude Opus (author on Composer)
**Scope**: 26 code files + spec 0005 (index, verify), uncommitted (all files untracked vs `main`)
**Verdict**: Changes requested

## Summary

The change adds Mini App sign-in. The server checks the Telegram initData signature (HMAC) and the `auth_date` window, guards against replay with Valkey `SET NX` on the lowercase `hash`, upserts the user, and issues a `__Host-lcc_app` session. The client asks `/v1/me` first, then posts initData, then routes by `base`. The domain verifier is clean and well tested. The cookie settings, the mapping of Valkey errors to 503, and the "never use Unsafe / never log initData" rules are all followed. The main problems are around the edges of the session lifecycle:

- Logout signs the user out of every client, admin included.
- The replay "re-issue" path skips the blocked check.
- With no trust proxy configured, the global throttler buckets every user behind Caddy into one IP.
- The client shows raw English server messages.
- The tests do not prove the replay-after-logout and Bootstrap acceptance criteria they claim to cover.

## Major

### 🟠 Logout revokes every session on every client, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:125-128`

**Problem**: `logout()` calls `signIn.signOutEverywhere(userId)`. That revokes every session row for the user, for `miniapp`, `pwa` and `admin` alike (`PostgresSessionStore.deleteUserSessions` / `listUserSessions` do not filter by client). The spec's API table says `POST /v1/auth/logout` means "SignOut".
**Why it matters**: An organizer or admin who taps logout in the Mini App is silently thrown out of the admin panel and the PWA. The session model is built as one session per (user, client) precisely so that clients stay independent. This undoes it.
**Suggested fix**: Use `signIn.signOut()`, which ends this browser's session and clears its cookie, then clear the replay keys for the user. Keep "sign out everywhere" for erasure and blocking only. Add a test showing that an admin session survives a Mini App logout.

### 🟠 Replay re-issue skips the blocked/erased check and revokes the victim's session, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:68-88`

**Problem**: When the hash already exists and the user has an active Mini App session, the code calls `signIn.signIn(existingUserId)` and returns `principal.base` without checking `base === "blocked"`. A user blocked while holding a session (blocking does not revoke sessions in this slice) gets a 200 with a new session row and `base: "blocked"`. `screenFromBase` then maps that to the visitor S02 screen. More broadly, this path hands a fresh session to anyone who presents a captured blob inside the BR04 window (24 hours), as long as the real user is still logged in. That is the normal state for 30 days. It also revokes the real user's session, because there is one session per client. Within the window, replay protection therefore only bites when the user has no session.
**Why it matters**: AC-3 says to refuse blocked users before signIn and return 403. On top of that, the spec's stated goal ("не даю украденному blob жить вечно", i.e. a stolen initData blob must not stay usable forever) is mostly not met inside the window.
**Suggested fix**: Load the principal before re-issuing and return 403 `account_blocked` for blocked users. Escalate the re-issue trade-off to `/architect`. One option is to re-issue only when the request still carries the existing session cookie. Another is to accept the risk explicitly in the spec Consequences. Either way, write a test for "replay + blocked → 403".

### 🟠 No trust proxy, so the global throttler sees every user as one IP, `apps/server/src/main.api.ts:9-20`, `apps/server/src/app.api.module.ts:34-36`

**Problem**: `ThrottlerGuard` is global at 120 requests/min per IP, and trust proxy is not configured. The spec defers it as "Assumed follow-up". Behind Caddy, every request comes from the proxy's address.
**Why it matters**: In staging and production the whole club shares one budget of 120 requests/min. A handful of members opening the app at once will get 429 on `/v1/me` and on auth. The spec's per-IP limit (30/min, AC-6) is also meaningless without the real client IP.
**Suggested fix**: Configure one trusted hop for Caddy on the Node adapter (or a throttler `getTracker` that reads the Caddy-set client IP), and add a test that two `X-Forwarded-For` values get separate buckets. Do this before any deploy behind Caddy.

### 🟠 Client shows raw English server messages and does not route `account_blocked` to the suspended screen, `apps/web/src/features/auth/Bootstrap.tsx:57-60`, `:159-173`

**Problem**: The error screen renders `auth.message`, which comes straight from the server ("Invalid Telegram data", "Account is blocked", "Telegram data is stale…"). `screenFromBase` sends `blocked` and every unknown value to the visitor screen. The spec maps blocked to S16 suspended, and `initdata_stale` should tell the user to reopen the app.
**Why it matters**: Russian-speaking users see English text. This breaks the AGENTS.md rule "strings only in `packages/i18n`" and the spec's routing table for `base`.
**Suggested fix**: Map each error `code` (`initdata_invalid`, `initdata_stale`, `initdata_replay`, `account_blocked`, `auth_unavailable`, `rate_limited`) to an i18n key, with the S16 variants for each. Never render the server's `message`. Handle `blocked` explicitly in `screenFromBase`.

### 🟠 Tests do not prove what AC-2 and AC-4 claim; the live suite passes on 503, `apps/server/src/modules/auth/application/miniapp-auth.live.test.ts:44-47`, `:111-120`

**Problem**:

- The live "signs in" test returns early as a pass when the API answers 503.
- The "logout clears replay" test signs the second login with `auth_date: now + 1`. That is a different hash, so it succeeds whether or not `releaseByUserId` works.
- The whole suite is skipped unless `DATABASE_URL`/`VALKEY_URL` are set and the API is already running on port 3001, so CI is unlikely to run it.
- `MiniAppAuthService` has no unit or Nest testing-module tests. That leaves untested: re-issue, release on failure, blocked during re-issue, the superadmin grant, and BR04 → TTL.
- There is no test that Bootstrap tries `/v1/me` first and only then POSTs (a critical scenario for AC-4).
  **Why it matters**: The authentication branching is security-relevant, and `verify.md` marks AC-2 as `[x]` on evidence that does not exercise it.
  **Suggested fix**: Write service tests with `Test.createTestingModule`, using a real or fake Valkey and a test database. Replay the _same_ initData after logout and expect 200. Fail on 503 instead of passing. Add a Bootstrap component test with mocked `fetch` to show that no POST happens when `/v1/me` returns 200.

## Minor

### 🟡 Blocked and superadmin side effects run before the blocked check, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:92-105`

`upsertUser` writes `telegram_username` and `last_login_at` into a blocked or _erased_ row before the refusal. For an erased (152-FZ) account, that puts personal data back. `ensureSuperadmin` can also grant `superadmin` to a blocked account. Neither the role grant nor sign-in is audited (the spec's `SESSION_SIGN_IN` is Assumed but missing, and a role grant counts as a critical action). Load and check the status first, write audit entries for the grant and the sign-in, and skip writes on erased rows.

### 🟡 Upsert is select-then-insert, not ON CONFLICT, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:130-158`

AC-3 says ON CONFLICT. Two concurrent first logins with different hashes (two devices, or a double launch) race on the `telegram_id` unique index and one of them gets a 500. Use `insert … onConflictDoUpdate({ target: users.telegramId })` with `returning({ id })`.

### 🟡 Concurrent request with the same hash gets 401 while the key is still `pending`, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:67-88`

A reload mid-request, or two WebViews, means the second POST sees `pending`, gets `getUserId` → null, and returns `initdata_replay`. The client then shows an error even though the first request succeeds. Consider a short retry or wait, or a distinct `initdata_pending` code that the client retries once.

### 🟡 Valkey failure after signIn leaves a live session behind a 503, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:107-121`

If `bindUser` or `indexUser` throws, the cookie is already set and the session row exists, but the response is 503. The same applies to logout: if `releaseByUserId` throws after `signOutEverywhere`, the user is logged out but the replay key survives. Reopening with the same initData then gets 401 `initdata_replay` for up to BR04. Clear replay state before revoking, or treat replay cleanup on logout as best effort.

### 🟡 `releaseByUserId` only tracks the most recent hash, `apps/server/src/modules/auth/infra/initdata-replay.store.ts:42-58`

The secondary index is one key holding one value, and the re-issue path never updates it. That is fine for the current flow, but it is fragile. A Valkey SET per user, or deleting by pattern, matches the spec's "DEL replay keys for this user" better. The index write and the hash write are also not atomic (MULTI).

### 🟡 No Valkey connect or command timeout, and no client fetch timeout, `apps/server/src/infra/valkey/valkey.module.ts:30-34`, `apps/web/src/features/auth/api.ts:23,44`

If Valkey is blackholed rather than refusing connections, ioredis waits out the default 10s `connectTimeout` plus a retry before the 503 that AC-6 expects. The client `fetch` has no `AbortSignal.timeout`, so the splash screen can hang indefinitely. Set `connectTimeout` and `commandTimeout` (around 1–2s), and give the client a timeout that falls back to S16.

### 🟡 `APP_ORIGIN` is declared but not wired to `trustedOrigins`; no CORS for the `VITE_API_URL` override, `apps/server/src/modules/auth/auth.module.ts:20-30`, `apps/server/src/env.ts:34`

The spec says trustedOrigins should be `APP_ORIGIN`. Same-origin works today through the `Sec-Fetch-Site` check, but the documented `VITE_API_URL` cross-origin probe would fail: there is no CORS, and the cross-origin write check refuses the sign-in. Either wire `trustedOrigins: [APP_ORIGIN]` plus CORS for that origin, or drop the override. `SESSION_COOKIE_SECURE` is also declared and unused.

### 🟡 AC-6 is partly unimplemented while `verify.md` reads as done

The dedicated 30/min route limit and the fail-counter increment on an invalid verify are not built. They are marked "Assumed follow-up" in the build plan, but AC-6 states them. Track them as explicit Follow-up items so `/check verify` does not pass AC-6.

### 🟡 Fixtures only check the verifier against its own signer, `apps/server/src/modules/auth/domain/verify-init-data.test.ts`

Every vector is produced by `signInitDataForTests`, which uses the same `URLSearchParams` encoding as the verifier. An encoding bug, such as `+` versus `%20` or how `signature` is handled, would pass both sides. Add one known-good vector in real Telegram format (hand-encoded `%20`/`%2B`, with a `signature` field).

### 🟡 Controller duplicates the contract schema, `apps/server/src/modules/auth/http/miniapp-auth.controller.ts:14-16`

`bodySchema` repeats `MiniAppAuthBodySchema` from `@lcc/contracts`, and the response is not typed as `MiniAppAuthResponse`. Import the contract schema so OpenAPI and runtime validation cannot drift.

## Nits

- ⚪ `apps/server/src/modules/auth/application/miniapp-auth.service.ts:41`: the `as { maxAgeHours: number }` cast hides the typed return of `getBusinessRule("BR04")`. Let inference do the work.
- ⚪ `apps/server/src/modules/auth/domain/verify-init-data.ts:114`: `signInitDataForTests` ships in the production domain file. Move it to a test fixture module.
- ⚪ `apps/server/src/modules/auth/http/miniapp-auth.controller.ts:38`: `@Can(MatrixPolicy, "welcome")` on logout reads oddly, because `public.welcome` allows anonymous users and the global auth guard does the real work. A named `session.self` policy would be clearer.
- ⚪ `apps/server/src/modules/auth/infra/session-auth.provider.ts:35`, `postgres-session.store.ts:130`: an unknown `client` silently defaults to `miniapp`. Rejecting it is safer.
- ⚪ `apps/server/src/modules/auth/http/dev-session.controller.ts:43`: the dev issuer is allowed in staging, so anyone who can reach staging can mint a session for any `telegram_id`. This predates the change, but it conflicts with "staging like production".

## Strengths

- `verifyInitData` is a pure, injectable-clock domain function. It validates the hash shape before `timingSafeEqual` (no throw on a short hash), normalizes the hash to lowercase for the replay key, strips `signature`, and distinguishes `stale` from `invalid`. Its unit tests cover the spec's edge list.
- Valkey errors map cleanly to 503 `auth_unavailable` in one `run()` wrapper, and replay-key TTLs are bounded by the remaining lifetime of the blob.
- The session cookie is correct for its context: `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax`, `path=/`, no in-memory storage. The client reads only `WebApp.initData` from the platform layer. No initData or tokens reach logs.

## Test coverage

Covered:

- Domain verifier: valid, tampered hash, short hash, uppercase hash, stale, future `auth_date`, a plus sign in the name, empty or oversized input.
- Replay store: NX acquire and miss, Redis error → 503, clearing the secondary index.
- Web API client: response mapping.
- Live HTTP suite (opt-in, needs a running server): happy path, 401 codes, blocked → 403.

Not covered:

- `MiniAppAuthService` branching: re-issue, blocked during re-issue, release on failure, the superadmin grant, the TTL calculation.
- Logout clearing replay for the _same_ hash, and logout's effect on other clients.
- Bootstrap's `/v1/me`-first routing and its error/blocked screens.
- Throttling behind the proxy.

The live suite passes on 503 and is unlikely to run in CI.
