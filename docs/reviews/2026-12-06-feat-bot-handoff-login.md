# Review, feat/bot-handoff-login (feature 54, spec 0052), 2026-12-06

**Reviewed by**: Claude Opus (author on Composer)
**Scope**: 11 files, uncommitted (only feature 54 / spec 0052 hunks)
**Verdict**: Blocked

## Summary

The change adds a bot-issued HMAC login link (`telegramId.exp.mac`, 10 minute TTL) that the web Bootstrap exchanges via `POST /v1/auth/telegram/handoff` for the normal app session cookie, with one-time consumption in the Valkey replay store. The shape is right: signing and verification live in `auth`, `notifications` only asks `auth` for a URL, the MAC compare is constant-time, and the endpoint sits behind the global throttler. There are two blockers. First, the one-time guarantee (AC-4) can be bypassed because the token encoding is malleable and the replay key hashes the raw string. Second, `/start` sent in a group chat posts the sender's login link where every member can see it. The handoff path also wipes the stored Telegram username, and the security-relevant branches have almost no tests.

## Blockers

### 🔴 One-time consume is bypassable: the token is malleable and the replay key hashes the raw string, `apps/server/src/modules/auth/domain/bot-handoff.ts:25-31`, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:169-174`

**Problem**: `verifyBotHandoff` parses `idRaw` and `expRaw` with `Number()`, rebuilds the body from the parsed numbers, and checks the MAC against that rebuilt body. `authenticateHandoff` then keys the replay entry on `sha256(token)` of the **raw** submitted string. Many different strings parse to the same numbers. I checked in Node that `042`, `+42`, `0x2A`, `42e0` and ` 42` all become `42` and rebuild the canonical body, and the same works for `exp`. Each variant carries the same valid MAC but hashes to a different replay key.
**Why it matters**: Anyone holding a link, even one already used (from browser history, the `nginx` access log of the web container, a screenshot, or a forwarded message), can mint any number of fresh sessions for that member until `exp`. AC-4 ("a second POST with the same token fails") holds only for byte-identical replays. This is the property the spec relies on to make a public auth endpoint acceptable.
**Suggested fix**: Make the token canonical. Require `idRaw` and `expRaw` to match `^[1-9]\d*$` and the MAC to match the base64url alphabet at its exact length, and reject anything else as `handoff_invalid`. Key the replay entry on the verified canonical body or the MAC, not the raw input. Add domain tests showing that each non-canonical variant is rejected, plus a service test showing that a variant of a consumed token is refused.

### 🔴 `/start` in a group or supergroup leaks the sender's login link to every member, `apps/server/src/modules/notifications/application/telegram-webhook.service.ts:53-55, 62-90`

**Problem**: `handleUpdate` sends `/start` (including `/start@bot`) to `replyStart(chatId, from.id)` without checking `message.chat.type`. `replyStart` now always mints a handoff URL for `from.id` and posts it to `chatId`, which may be a group. The bot is expected to be an admin of the club chat (`TELEGRAM_CLUB_CHAT_ID`, used for kicks), and admin bots receive every message there.
**Why it matters**: One `/start@bot` in the club chat publishes a bearer link that signs in as that member. The first member to tap it gets a session as someone else, and with the blocker above, every member can. This defeats the rule that identity comes only from verified Telegram data, and it is account takeover.
**Suggested fix**: Issue the handoff button only when `message.chat.type === "private"` and `chat.id === from.id`. Either ignore `/start` in non-private chats or reply there without the `url` button. Add webhook tests for a private chat (button present), a group chat (no handoff), and no bot token or origin (no handoff, only `web_app`), which is the spec's own critical scenario.

## Major

### 🟠 Handoff login erases the stored Telegram username, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:183, 326-331`

**Problem**: `authenticateHandoff` calls `upsertUser(verified.telegramId, undefined)`. For an existing user, `upsertUser` writes `telegramUsername: username ?? null`, so every handoff login sets the username to `NULL`.
**Why it matters**: `telegramUsername` feeds `profiles` (`catalog.service.ts`, `catalog-visibility.ts`) and admin views. Members who sign in through the fallback disappear from username search and display until their next initData login. That is silent data loss on the exact path staging users will hit.
**Suggested fix**: Leave `telegramUsername` unchanged when the caller has no username (update only `lastLoginAt`). Optionally carry `from.username` from the webhook into the upsert on the bot side; it should not go into the token. Add a test that an existing username survives a handoff login.

### 🟠 Security-relevant branches are mostly untested, `apps/server/src/modules/auth/domain/bot-handoff.test.ts`, `apps/server/src/modules/auth/application/bot-handoff-auth.test.ts`, `apps/server/src/modules/notifications/application/telegram-webhook.service.test.ts`

**Problem**: The domain tests cover a round trip, one appended-character tamper, and expiry. Missing cases: wrong key, wrong part count, non-numeric or zero id, non-canonical encodings, and a forged MAC with the right length. The service test mocks the replay store to return `"exists"` on the second call, so it shows only that the code branches on the mock. It does not show that a real key collision happens. The test also spies on private methods, and it skips several paths: `handoff_stale` versus `handoff_invalid` mapping to 401, the blocked-account release, release on unexpected errors, `signIn` metadata (`client: "miniapp"`), and the 503 when the bot token is missing. The webhook test only adds the constructor argument and never asserts the keyboard. There is no controller test for the schema rejection path.
**Why it matters**: The project rules require test-first work for auth and RBAC logic. Both blockers above would have been caught by the AC-4 and AC-2 tests listed in the spec's own critical scenarios table.
**Suggested fix**: Add the domain cases above. Run the service against a fake replay store that implements NX semantics instead of a scripted mock, and assert the error codes and release calls. Add webhook keyboard tests for private, group, and unconfigured cases.

## Minor

### 🟡 Handoff runs before `GET /v1/me` and strips the URL only after the await, `apps/web/src/features/auth/Bootstrap.tsx:87-101`

A member who already has a session and taps an old or used link gets an error screen instead of landing in the app. The `?handoff=` query also stays in the URL until the POST resolves, so a reload or React StrictMode's double effect in dev sends a second POST. That second POST fails with `handoff_invalid` and shows an error although the cookie was set. Read the token and `replaceState` before calling `authHandoff`. If the exchange fails, fall back to `fetchMe()` before showing the failure screen.

### 🟡 Bot copy bypasses `bot-copy.ts` and i18n, and the new labels contradict the message text, `apps/server/src/modules/notifications/application/telegram-webhook.service.ts:71, 86, 97-100`, `apps/server/src/modules/notifications/domain/bot-copy.ts:44`

The fallback sentence and the button labels («Войти по ссылке», «Открыть Mini App») are inline Russian literals in the application service. The same sentence is duplicated in two branches, and it is appended even when no handoff button is rendered (no bot token or origin). The anonymous copy tells users to press «Открыть приложение», but the button now reads «Открыть Mini App». Move the strings into `bot-copy.ts` or the dictionary, show the hint only when a handoff URL exists, and align the labels.

### 🟡 The raw bot token is used as the HMAC key without domain separation, `apps/server/src/modules/auth/domain/bot-handoff.ts:13, 31`

initData and Telegram Login each derive their own key (`HMAC("WebAppData", token)` and `SHA256(token)`). The handoff signs `id.exp` directly with the bot token. There is no collision today, but a future feature that also MACs short strings with the bot token could produce interchangeable tokens. Derive a purpose key (for example `HMAC(botToken, "lcc-bot-handoff-v1")`), or add a version and purpose prefix to the signed body. A dedicated `HANDOFF_SECRET` would also stop bot-token rotation from being the only way to revoke links.

### 🟡 The session is labelled `client: "miniapp"` although the link opens in a browser, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:193-196`

The `url` button opens Telegram's in-app browser or an external browser, not a Mini App. Labelling the session `miniapp` skews `hasActiveClientSession` and logout replay cleanup (`initdata`), and it misreports the client in session lists and the audit trail. Record the actual surface, or at least document why `miniapp` is intended.

### 🟡 The token reaches access logs as a GET query, `apps/web/nginx.conf`, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:145`

`/?handoff=<token>` is a top-level navigation, so the web container's default nginx `access_log` and any upstream proxy log keep the full token. Logs are only acceptable if the one-time property holds, which the first blocker breaks. Consider moving the token into the fragment (`/#handoff=`, never sent to servers), or redacting `handoff` in access logs.

### 🟡 The replay entry is released after a session may already exist, `apps/server/src/modules/auth/application/miniapp-auth.service.ts:197-211`

If `signIn` succeeds and `bindUser` then throws (Valkey blip → `ServiceUnavailableException`), the catch releases the replay key, so the token works again while a session was issued. Bind before `signIn`, or skip release once `signIn` has completed.

### 🟡 The auth AGENTS note is not updated (AC-6), `apps/server/AGENTS.md`

The Access / auth section still lists replay kinds as `initdata` / `tglogin` / `adminlogin` and does not mention `POST /v1/auth/telegram/handoff` or the bot `/start` link. AC-6 asks for this note.

## Nits

- ⚪ `apps/server/src/modules/auth/domain/bot-handoff.ts:3` and `miniapp-auth.service.ts:28`: the 10 minute TTL is defined twice. Export one constant from the domain, or source it from `settings` like BR04.
- ⚪ `apps/server/src/modules/auth/domain/bot-handoff.ts:37`: no upper bound on `exp - now`. Rejecting tokens with `exp > now + TTL` adds cheap defense in depth.
- ⚪ `apps/server/src/modules/auth/application/bot-handoff-auth.test.ts:47`: the comment "stub private via prototype if needed" is stale. Spying on private methods couples the test to implementation details.

## Out of scope but in reviewed files (not counted in verdict)

- `apps/web/src/features/auth/Bootstrap.tsx:184-191`: the `openTelegram` screen now shows hardcoded staging debug copy ("Нет данных Telegram (initData)", "баннер build-5") in **all** environments, replacing the `t("auth.openInTelegram*")` keys. `StagingTelegramProbe` and the `[code/status]` error suffix are gated on `hostname.includes("sslip.io")`. These look like part of the sslip staging work, not 0052, but they would ship with this commit and break the i18n rule. Split them out or gate them properly.

## Strengths

- The layering is clean. Token issue and verify are pure domain functions in `auth`. `notifications` only asks `auth` for a URL, so the bot token never leaves `auth` or reaches the client, and the existing `notifications → auth` edge is reused without a cycle.
- The MAC check is length-guarded `timingSafeEqual`, and the MAC is checked before expiry, so a tampered token never returns a "stale" oracle. The endpoint reuses the existing Zod contract, the global `ThrottlerGuard`, the `SignInService` cookie path, and the blocked-account check, and errors map to dedicated i18n strings on the client.

## Test coverage

The three targeted suites pass (6 tests). Covered: the domain round trip, expiry, one tamper case, and a mock-driven second-call rejection. Not covered: non-canonical and malformed token rejection, wrong key, stale-versus-invalid HTTP mapping, blocked and error release paths, username preservation, private versus group chat handling, keyboard presence and absence when the bot token or `APP_ORIGIN` is missing, the controller schema rejection, and the Bootstrap handoff branch (stripping the query, already-signed-in fallback).
