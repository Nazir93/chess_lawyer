# 0006. PWA: вход через Telegram Login и установка

**Date**: 2026-11-26
**Status**: Accepted

## Summary

Тот же аккаунт вне Telegram: официальный Telegram Login Widget → серверная проверка подписи (алгоритм Login Widget, не Mini App), сессия `client=pwa` на cookie `__Host-lcc_app`, экраны P01 / P02 / P04. Манифест и service worker кэшируют только оболочку. Web Push — фича 30. Домен `app.` и подтверждение у BotFather — ops (Q21 decided default).

## Requirements

**User stories**:

- Как член или посетитель в браузере, я вхожу кнопкой Telegram Login и попадаю в тот же аккаунт, что в Mini App.
- Как пользователь на телефоне, я устанавливаю PWA и открываю оболочку офлайн без закрытых данных.
- Как сервер, я принимаю только подлинные свежие данные Login Widget и не кэширую ПДн в SW.

**Acceptance criteria**:

- **AC-1**: `POST /v1/auth/telegram/login` проверяет Login Widget HMAC: secret = SHA256(bot_token) raw bytes, data-check-string = sorted `key=value` lines excluding `hash` and empty values, timing-safe compare; bad/missing hash → 401 `login_invalid`. Never trust client-only widget state.
- **AC-2**: `auth_date` in BR04 window; future skew 60s; replay keyed by **lowercase hex of Login `hash`** in Valkey (`auth:tglogin:{hash}`); verify → SET NX → upsert → signIn `client=pwa`; idempotent re-issue if same hash + active pwa session; after logout release replay; blocked/erased → 403 `account_blocked`.
- **AC-3**: Upsert `users` by `telegram_id` (same path as Mini App); session cookie `__Host-lcc_app` SameSite=Lax; body `{ userId, base }` (`MeAuthResponseSchema`); Mini App and PWA sessions coexist (one active per client).
- **AC-4**: Platform routing: if `isTelegramMiniApp()` → existing Mini App bootstrap (0005); else PWA: S01 → me-first; on 401 show P01 (Telegram Login Widget via `platform/pwa`); on success route by base (same table as 0005); network/errors → S16 with i18n codes.
- **AC-5**: `vite-plugin-pwa` (Workbox): precache shell only (HTML, JS/CSS assets, icons, offline fallback). Never cache `/v1/*` or any authenticated JSON. `noindex` remains. Manifest: name, maskable icons, theme Emerald, `display: standalone`, `start_url: /`.
- **AC-6**: P02 after first successful PWA login (dismissible, stored as `localStorage` flag `lcc.pwaInstallDismissed` Assumed — not ПДн). iOS guide (Safari → Share → Home Screen) + «Open in browser» + «Copy URL»; if opened inside Telegram in-app browser → paste-into-Safari copy. Android/desktop: `beforeinstallprompt` when available. P04: offline shell shows S16 offline; no closed API data from cache.
- **AC-7**: Logout (PWA): `signOut()` this session + release login replay + clear Cache Storage for this origin + unregister push subscription if any (stub OK until feature 30). Version gate Assumed: SW `skipWaiting` + client shows «update available» when new SW waiting (S16 update).
- **AC-8**: Tests: Login verifier fixtures (valid, bad hash, empty field omitted, stale, future); live POST → cookie → me; SW does not put `/v1/me` in cache; typecheck/depcruise green. Cookie probe checklist for Safari iOS / Chrome Android / desktop PWA in verify.md.

## Decision

**Chosen option**: Separate domain verifier for Login Widget (SHA256(token) secret) beside Mini App verifier; shared upsert/session/replay store pattern; `client=pwa`; vite-plugin-pwa shell-only; platform branch in AuthBootstrap.

**Implementation skills**: `telegram-miniapps` (platform split) · `nestjs-auth` · `nestjs-feature` · `tdd` · `nestjs-testing`

## Feature design

### Auth algorithms (do not mix)

| Surface                  | Secret key                           | Check string                                 |
| ------------------------ | ------------------------------------ | -------------------------------------------- |
| Mini App initData (0005) | HMAC-SHA256("WebAppData", bot_token) | sorted fields, strip hash+signature          |
| Login Widget (this)      | SHA256(bot_token) raw digest         | sorted fields, strip hash, skip empty values |

### Client flow (PWA)

```
detect platform
  → Mini App → 0005 bootstrap
  → PWA:
      S01 splash
      → GET /v1/me == 200 → route by base (maybe P02 prompt)
      → else P01 Telegram Login Widget (data-onauth)
      → POST /v1/auth/telegram/login { id, first_name?, last_name?, username?, photo_url?, auth_date, hash }
      → route by base; offer P02 if not dismissed
```

### API

| Endpoint                       | Auth        | Notes                                                       |
| ------------------------------ | ----------- | ----------------------------------------------------------- |
| `POST /v1/auth/telegram/login` | `@Public()` | body Login payload; success Set-Cookie + `{ userId, base }` |
| `POST /v1/auth/logout`         | session     | existing; PWA client also clears SW caches                  |
| `GET /v1/me`                   | session     | existing                                                    |

### Value sourcing

| Value             | Source                                                           |
| ----------------- | ---------------------------------------------------------------- |
| Login fields      | Official Widget `data-onauth` → `platform/pwa/telegram-login.ts` |
| Bot token         | `TELEGRAM_BOT_TOKEN` (same as Mini App)                          |
| maxAge            | `settings.getBusinessRule("BR04")`                               |
| Replay id         | lowercase Login `hash`                                           |
| Session client    | `"pwa"`                                                          |
| Install dismissed | `localStorage` key Assumed `lcc.pwaInstallDismissed`             |
| Theme             | existing `platform/pwa/theme.ts` (system)                        |

### Error codes

Reuse 0005 where possible: `login_invalid` / `login_stale` (401), `login_replay` (401), `account_blocked` (403), `auth_unavailable` (503), `rate_limited` (429).

### Security

- Widget script from `telegram.org` only; bot username from env `TELEGRAM_BOT_USERNAME` (public).
- Do not store `photo_url` in DB in this slice (profiles later); may ignore field after verify.
- Logout clears Cache Storage; never leave API responses in SW.
- CSP: Login Widget needs script from Telegram; document Caddy additions in Follow-up / snippet (Assumed report-only staging).

### Configuration

- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `APP_ORIGIN`, BR04
- Ops: confirm `app.<domain>` with BotFather for Login Widget (Q21)

## Build plan

1. [x] Domain `verifyTelegramLogin` + fixture signer tests → **AC-1**, **AC-2**, **AC-8**
2. [x] POST login + replay + upsert + `client=pwa` + contracts → **AC-2**, **AC-3**
3. [x] Web platform Login Widget + AuthBootstrap PWA branch + i18n P01 → **AC-4**
4. [x] vite-plugin-pwa manifest + shell SW + offline fallback P04 → **AC-5**, **AC-6**
5. [x] P02 install UI (iOS guide + beforeinstallprompt) + dismiss flag → **AC-6**
6. [x] Logout cache clear + update-available hook → **AC-7**
7. [x] verify.md device checklist; live auth test → **AC-8**

## Consequences

**Positive**: Same account on Mini App and browser; installable shell; clear split of verify algorithms.

**Negative / tradeoffs**: Login Widget requires BotFather domain confirm; iOS install is manual (no prompt); SW update UX is soft until forced version API exists.

**Neutral**: Web Push stays feature 30; admin stays separate app.

## Follow-up

- [ ] Feature 30: Web Push VAPID
- [ ] Caddy CSP allowlist for `telegram.org` Login script
- [ ] Forced API/shell version skew endpoint if NFR update banner needs server signal
- [ ] Bearer fallback only if cookie fails on a required PWA browser (probe)

## Rationale

See [rationale.md](./rationale.md).
