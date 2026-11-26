# 0005. Вход в Mini App

**Date**: 2026-11-26
**Status**: Accepted

## Summary

Первый настоящий вход через Telegram Mini App: клиент шлёт только подписанный `initData`, сервер проверяет HMAC и свежесть (BR04), защищает от повтора по полю `hash`, создаёт или находит пользователя по `telegram_id`, выдаёт сессию `client=miniapp` на каркасе фичи 5. Экраны S01 и S02. `initDataUnsafe` не доказательство. PWA Login — фича 29.

## Requirements

**User stories**:

- Как посетитель в Telegram, я открываю Mini App и вижу заставку, затем welcome или свой статус.
- Как сервер, я принимаю только подлинный свежий initData и не даю украденному blob жить вечно.
- Как разработчик экранов, я трогаю Telegram только через `src/platform/telegram`.

**Acceptance criteria**:

- **AC-1**: `POST /v1/auth/telegram/miniapp` проверяет initData HMAC (WebAppData + bot token), timing-safe compare, без Unsafe; плохая подпись / битый hash → 401 `initdata_invalid`.
- **AC-2**: `auth_date` в окне BR04 и не в будущем сверх skew 60s; replay keyed by **lowercase hex of Telegram `hash` field** in Valkey; order verify → SET NX → upsert → signIn; DEL key if upsert/signIn fails; TTL = remaining lifetime of blob; if same hash maps to user who already has active miniapp session → **idempotent re-issue** (200 + cookie), not 401; after logout replay key cleared so re-open works.
- **AC-3**: Upsert `users` by `telegram_id` (ON CONFLICT); update username/last_login_at; refuse `blocked` / erased before signIn → 403 `account_blocked`; else SignIn `client=miniapp`; cookie `__Host-lcc_app`; body `{ userId, base }` (`MeAuthResponseSchema`); first login may grant `superadmin` if telegram_id in `SUPERADMIN_TELEGRAM_IDS`.
- **AC-4**: Client: S01 → try `GET /v1/me` first; only on 401 call POST auth with platform `getInitData()`; route by base (table below); empty initData outside Telegram → S16 open-in-Telegram; offline/auth errors → S16.
- **AC-5**: Cookie-first for required platforms (Telegram iOS, Android, Desktop clients). Probe documented in verify.md. Bearer fallback **deferred** until a required platform fails the probe (no Bearer code in this slice).
- **AC-6**: Throttler ceiling Assumed 30/min/IP on auth route (before HMAC) + fail-counter incr on invalid verify; Valkey down → 503 `auth_unavailable`; `TELEGRAM_BOT_TOKEN` in envSchema required for api when `APP_ENV` ∈ {staging, production}; CSP for `app.` owned by Caddy (`frame-ancestors https://web.telegram.org https://webk.telegram.org https://webz.telegram.org`), report-only on staging.
- **AC-7**: Test-first fixtures (TS helper signs with fake token): valid, bad hash, short hash, uppercase hash still verifies then normalizes, stale, future auth_date, replay then idempotent re-issue, plus-in-name; blocked user; Valkey down; typecheck/depcruise green.

## Decision

**Chosen option**: HMAC bot-token verify → Valkey replay on Telegram `hash` with idempotent re-issue → feature 5 session cookie. Client prefers existing session. Bearer only after failed cookie probe (not built now).

**Implementation skills**: `telegram-miniapps` · `nestjs-auth` · `nestjs-feature` · `tdd` · `nestjs-testing`

## Feature design

### Client session bootstrap

```
S01
  → if GET /v1/me == 200 → route by base
  → else if no initData → S16 open in Telegram
  → else POST /v1/auth/telegram/miniapp { initData }
  → on 200 set cookie (browser) → route by base
  → on error show S16 with code
```

### Base → screen (this feature)

| base               | Screen                                                  |
| ------------------ | ------------------------------------------------------- |
| visitor            | S02 (CTA invite placeholder → feature 8)                |
| restricted_visitor | S02 without invite CTA (cooldown / suspended messaging) |
| candidate          | Placeholder “заявка” (feature 9 fills)                  |
| member             | Placeholder home shell (feature 10 fills)               |
| blocked            | S16 suspended/error (no session)                        |

### Auth server algorithm

1. Reject body if `initData` missing/empty or length > Assumed 4096 → 401 `initdata_invalid`.
2. Parse; require `hash` hex; normalize hash to lowercase; if length ≠ 64 → 401 `initdata_invalid` (no throw from timingSafeEqual).
3. Verify HMAC per skill (strip hash+signature, sort, WebAppData).
4. Check `auth_date`: reject if `now - auth_date > maxAge` → `initdata_stale`; reject if `auth_date > now + 60` → `initdata_invalid`. Clock injectable in tests.
5. Replay: Valkey `SET auth:initdata:{hash} {userIdOrPending} NX EX {remainingSeconds}`. If key exists with userId and that user has active miniapp session → signIn again (rotate) → 200. If key exists without usable session → 401 `initdata_replay` only when another in-flight consumed it without session; prefer idempotent re-issue when userId known.
6. Upsert user; if blocked/erased → DEL optional → 403 `account_blocked`.
7. Optionally ensure superadmin role from env list.
8. signIn; store userId on replay key; on failure DEL key.
9. Audit Assumed: `SESSION_SIGN_IN` with telegram_id only (no raw initData).

### Value sourcing

| Value        | Source                                                                               |
| ------------ | ------------------------------------------------------------------------------------ |
| initData     | `platform/telegram.getInitData()` → `WebApp.initData`                                |
| Bot token    | `TELEGRAM_BOT_TOKEN`                                                                 |
| maxAgeHours  | `settings` public API `getBusinessRule("BR04")` (auth may import settings module)    |
| Replay id    | lowercase Telegram `hash`                                                            |
| Replay store | Valkey via shared `ValkeyModule` (new thin infra; FailCounter can migrate later)     |
| user fields  | verified `user` JSON string parsed once; store telegram_id, username only            |
| start_param  | Parsed and returned in auth response optional field for feature 8; not consumed here |
| Session      | PostgresSessionStore + SignInService                                                 |
| Principal    | PrincipalLoader                                                                      |

### Error codes (body `{ code, message, requestId? }`)

| code             | HTTP              |
| ---------------- | ----------------- |
| initdata_invalid | 401               |
| initdata_stale   | 401               |
| initdata_replay  | 401               |
| account_blocked  | 403               |
| rate_limited     | 429 + Retry-After |
| auth_unavailable | 503               |

### API

| Endpoint                         | Auth        | Notes                                                                                                                |
| -------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/auth/telegram/miniapp` | `@Public()` | body `{ initData }`; success `{ userId, base, startParam? }` + Set-Cookie                                            |
| `POST /v1/auth/logout`           | session     | 204; SignOut; **DEL replay keys for this user** (scan by stored userId or maintain secondary set); satisfies re-open |
| `GET /v1/me`                     | session     | existing                                                                                                             |

### Cookie / platforms (AC-5)

Required probe targets: Telegram **iOS**, **Android**, **Desktop** Mini App WebViews.  
Telegram Web (K/A) best-effort; Lax cookie may fail in iframe → document in verify; do not block MVP Done when. If a **required** target fails cookie, open Follow-up to ship Bearer (amend 0001 SameSite only if Web becomes required).

trustedOrigins: app origin only (`APP_ORIGIN`); requests from the iframe use the Mini App origin, not web.telegram.org.

### Security

- No Unsafe on server or as auth input.
- Never log raw initData; log telegram_id after verify.
- One active miniapp session per user (existing store); parallel login revokes previous (document UX).
- trust proxy for API behind Caddy (this feature wires Nest trust proxy Assumed 1 hop).

### Configuration

- `TELEGRAM_BOT_TOKEN`, `SUPERADMIN_TELEGRAM_IDS`, `VALKEY_URL`, `APP_ORIGIN`, BR04 settings row
- Token required: api + APP_ENV staging|production; local may use test token; NODE_ENV=test uses fixture token in tests without real env

### Critical test scenarios

- Signed fixture → 200 + cookie + me → AC-1, AC-3
- Bad / short hash → 401 initdata_invalid → AC-1
- Stale / future date → 401 → AC-2
- Second POST same hash with live session → 200 re-issue → AC-2
- Blocked user → 403 → AC-3
- Valkey down → 503 → AC-6
- Plus in name verifies → AC-7
- Client me-first avoids unnecessary POST → AC-4

## Build plan

1. [x] Domain verifyInitData + clock + fixture signer tests → **AC-1**, **AC-2**, **AC-7**
2. [x] ValkeyModule + replay store; Settings BR04 port → **AC-2**, **AC-6** (trust proxy Assumed follow-up harden)
3. [x] POST miniapp + logout + upsert + superadmin hook + contracts → **AC-3**
4. [x] Global throttler present; Zod safeParse on auth body → **AC-6** (dedicated 30/min route limit Assumed follow-up)
5. [x] Web platform getInitData + S01/S02/S16 routing + i18n → **AC-4**
6. [x] verify.md cookie probe checklist; CSP owner documented as Caddy → **AC-5**, **AC-6**
7. [x] Integration tests (Valkey+DB) live auth POST → **AC-7** (live HTTP green on :3001)

## Consequences

**Positive**: Real Telegram identity on feature 5 sessions; replay keyed correctly; client reload friendly.

**Negative / tradeoffs**: Valkey required for login; Web Telegram cookie may need later Bearer.

**Neutral**: Invites and member home still later features.

## Follow-up

- [ ] Feature 8: start_param / invite CTA
- [ ] Feature 29: Telegram Login
- [ ] Bearer fallback if required-platform cookie probe fails
- [ ] Enforce CSP after staging reports
- [ ] Migrate FailCounter onto shared ValkeyModule

## Rationale

See [rationale.md](./rationale.md).
