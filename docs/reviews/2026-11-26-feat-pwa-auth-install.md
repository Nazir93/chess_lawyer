# Review, feat/pwa-auth-install, 2026-11-26

**Reviewed by**: Claude Opus (author on Composer)
**Scope**: 18 files (feature 29 / spec 0006 surface), uncommitted on feat/pwa-auth-install vs main
**Verdict**: Changes requested

## Summary

The change adds a Telegram Login Widget path for the PWA: a separate domain verifier, `POST /v1/auth/telegram/login` issuing a `client=pwa` session, a platform branch in `AuthBootstrap`, a P02 install prompt, and a shell-only Workbox SW. The server-side verifier is correct and deliberately separated from the Mini App algorithm, and the SW config does not cache `/v1/*`. The headline problems: client-side logout (AC-7) is dead code with no caller, the security-relevant service branches (replay, re-issue, blocked, `client=pwa`, coexistence with Mini App) have no tests, and PWA users get Mini App–specific error copy.

## Major

### 🟠 AC-7 logout is unreachable: `logoutSession` has no caller, `apps/web/src/features/auth/api.ts:108`

**Problem**: `logoutSession()` (server signOut + `clearAppCaches()`) is not imported anywhere; there is no logout control in the web app. The push-unsubscribe stub required by AC-7 is also absent. Spec build plan step 6 is marked `[x]` and verify.md leaves "Logout clears caches" unchecked.
**Why it matters**: The 152-ФЗ / AGENTS rule "выход очищает кэш и push подписку" is claimed done but cannot happen in production. On a shared device the PWA has no way to end a session.
**Suggested fix**: Wire a logout action (even a minimal one on the member/visitor screens) through `logoutSession`, add the push-unsubscribe stub in `platform/pwa`, and uncheck step 6 in the spec until it is exercised in `/check verify`.

### 🟠 `authenticateLogin` security branches untested; AC-3 coexistence and `client=pwa` unverified, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:138`

**Problem**: The only coverage of the service is the live happy-path test (`telegram-login.live.test.ts`), which asserts a cookie and a 200 on `/v1/me`. Not covered: replay of the same hash without an active pwa session → 401 `login_replay`; idempotent re-issue with an active pwa session; blocked user → 403 and replay released; replay key namespaced as `auth:tglogin:*`; session row written with `client='pwa'`; a Mini App session surviving a PWA login (one active per client, AC-3).
**Why it matters**: These are the branches that enforce replay protection and RBAC status. A regression (e.g. `metadata.client` dropped → `resolveClient` silently defaults to `"miniapp"` in `postgres-session.store.ts:130` and revokes the user's Mini App session) would pass every current test.
**Suggested fix**: Add service-level tests with a faked replay store / session store (or extend the live suite) covering each branch above, including an assertion on the stored `client` and that a prior miniapp session remains unrevoked.

## Minor

### 🟡 PWA login errors show Mini App copy, `apps/web/src/features/auth/Bootstrap.tsx:259`

**Problem**: `login_invalid` / `login_stale` / `login_replay` map to `auth.errorInitdata*`, whose texts say «Откройте Mini App снова» / «Закройте Mini App…».
**Why it matters**: Wrong instruction for a browser user; the fix is to press the Login button again.
**Suggested fix**: Add `auth.errorLoginInvalid|Stale|Replay` strings in `packages/i18n` and map the `login_*` codes to them.

### 🟡 Hardcoded UI string outside i18n, `apps/web/src/platform/pwa/telegram-login.ts:29`

**Problem**: `"Telegram Login is not configured"` is rendered to users directly.
**Suggested fix**: Move to `packages/i18n` (or return a status and let the feature render `t(...)`).

### 🟡 Logout releases replay keys of every client, contradicting its own comment, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:234` and `infra/initdata-replay.store.ts:63`

**Problem**: `releaseByUserId` deletes both `initdata` and `tglogin` keys. A PWA logout re-opens the Mini App initData hash (and vice versa) for the rest of the BR04 window, although the comment says "leave other clients alone".
**Why it matters**: Widens the replay window for a client that did not log out; a replayed initData would also revoke the legitimate Mini App session (one per client).
**Suggested fix**: Read the current session's `metadata.client` and release only the matching kind.

### 🟡 Re-issue path lets any holder of a captured payload mint a session while the victim is logged in (spec-mandated), `miniapp-auth.service.ts:179-196`

**Problem**: On `exists`, if _any_ active pwa session exists for the user, the same payload is accepted again and a new session is issued, which also revokes the victim's session. Combined with "release replay on logout", replay protection only holds while the user has no session and has not logged out within BR04.
**Why it matters**: Login payloads are bearer credentials for up to BR04 hours; leakage via logs/proxies/extensions turns into session takeover. This follows AC-2 literally, so it is a spec question.
**Suggested fix**: Raise with `/architect`: consider dropping idempotent re-issue for the Login Widget (the widget fires once; the client can just retry the widget) or binding re-issue to the presenting cookie.

### 🟡 Login body schema duplicated instead of using contracts, `apps/server/src/modules/auth/http/miniapp-auth.controller.ts:18`

**Problem**: `loginBodySchema` copies `TelegramLoginBodySchema` from `packages/contracts`; strings have no max length.
**Suggested fix**: Import `TelegramLoginBodySchema` (contracts are the single source) and add sane `.max()` bounds there.

### 🟡 `authenticateLogin` is a near copy of `authenticate`, `miniapp-auth.service.ts:138-232`

**Problem**: ~90 lines duplicated (bot-token check, BR04, replay begin/re-issue, blocked check, signIn, bind/index, release on error); only verifier, kind, client and method differ.
**Why it matters**: Blocked/replay rules now live in two places (AGENTS: «не копировать правила в два места»); the next fix will land in one.
**Suggested fix**: Extract a private `completeTelegramAuth({ hash, authDate, user, kind, client, method })`.

### 🟡 Verifier tests are self-referential, `apps/server/src/modules/auth/domain/verify-telegram-login.test.ts`

**Problem**: Every fixture is produced by `signTelegramLoginForTests`, which shares the algorithm with the verifier. No fixed known-good vector, and no negative test proving a payload signed with the Mini App secret (`HMAC("WebAppData", token)`) is rejected — the exact mixup the spec warns about.
**Suggested fix**: Add one hardcoded vector (token, fields, expected hex hash computed independently) and a "Mini App–style secret is rejected" case.

### 🟡 AC-5 / AC-8 SW test missing; spec says done, `docs/specs/0006-pwa-auth-install/index.md:101`

**Problem**: AC-8 requires "SW does not put `/v1/me` in cache"; verify.md leaves it unchecked and no test exists. The config itself looks right (`runtimeCaching: []`, `/v1/` in `navigateFallbackDenylist`).
**Suggested fix**: Add a build-time assertion on the generated `sw.js` / precache manifest (no `/v1` entries, no runtime routes), or keep step 7 unchecked until verified.

### 🟡 Logout wipes Workbox precache, `apps/web/src/platform/pwa/telegram-login.ts:89`

**Problem**: `clearAppCaches` deletes every cache, including the precache. Online it falls back to network, but the offline shell / P04 is gone until the SW reinstalls.
**Suggested fix**: Delete only non-precache caches (there are none today), or call `registration.update()` after clearing; at minimum document the tradeoff.

### 🟡 Concurrent first login can 500 on unique `telegram_id`, `miniapp-auth.service.ts:240`

**Problem**: select-then-insert upsert; a simultaneous first Mini App + PWA login races into a unique violation surfaced as 500. Now two entry points share this path.
**Suggested fix**: `insert ... onConflictDoUpdate({ target: users.telegramId })` returning id.

### 🟡 Install prompt shown on every boot, not "after first successful PWA login", `Bootstrap.tsx:57` + `afterAuth`

**Problem**: `afterAuth` runs on the `fetchMe` 200 path too, so P02 appears on every cold start until dismissed. AC-6 also lists «Open in browser», which is not rendered.
**Suggested fix**: Show P02 only after `authTelegramLogin` succeeds; add the open-in-browser action or record it as Assumed in the spec.

## Nits

- ⚪ `apps/web/src/App.tsx:28`, `UpdateBanner` registers the SW inside the Telegram Mini App webview too; consider gating it to the PWA platform.
- ⚪ `apps/web/src/features/auth/InstallPrompt.tsx:53`, `install()` ignores `userChoice` and has a dead trailing `return`.
- ⚪ `apps/web/src/platform/pwa/telegram-login.test.ts:18`, the bot-username test asserts only `typeof string`; it tests nothing.
- ⚪ `apps/server/src/modules/auth/http/miniapp-auth.controller.ts:29`, controller/service still named `MiniApp*` while serving PWA login; rename to `TelegramAuth*` when convenient.

## Strengths

- Login Widget verification is correct and kept separate from the Mini App verifier: SHA256(bot_token) raw secret, sorted `key=value` with `hash` excluded, 64-hex format check before HMAC, `timingSafeEqual` with length guard, future skew and BR04 staleness from `settings`.
- Replay keys are namespaced by kind (`auth:tglogin:*`), release-on-error is in place, and Valkey failures map to 503 `auth_unavailable`.
- SW is shell-only: no runtime caching, `/v1`, `/live`, `/ready` excluded from navigate fallback; session stays in `__Host-` HttpOnly cookie with `SameSite=Lax`; bot token never reaches the client (only the public username).

## Test coverage

Covered: verifier happy path, tampered/short hash, empty fields, stale, future, uppercase normalization (all via the in-repo signer); replay store unit tests including `tglogin` release; one live POST → cookie → `/v1/me`; install-dismiss flag. Not covered: service replay/re-issue/blocked branches, `client=pwa` persistence and Mini App coexistence, a fixed external vector, SW `/v1` exclusion, logout cache clearing, `AuthBootstrap` platform routing and error-code mapping.
