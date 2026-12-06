# 0052. Bot handoff login for Mini App

**Date**: 2026-12-06
**Status**: Accepted

## Summary

When Telegram Mini App initData is empty (common on some staging and in app browser paths), the member still gets in. The bot `/start` offers a short lived signed link. The Mini App exchanges that token for the same HttpOnly session as initData login. The token is one time and keyed with the bot token, not a client secret.

## Requirements

**User stories**:

- As a member who opens the club from the bot, I want a «Войти по ссылке» fallback when Mini App auth fails, so I can use the app on staging and flaky Telegram clients.
- As the club, I need that link to be short lived, server verified, and not reusable after success.

**Acceptance criteria**:

- **AC-1**: `POST /v1/auth/telegram/handoff` accepts `{ token }`, verifies HMAC (bot token key) + expiry, creates the same session cookie path as miniapp initData auth, returns `{ userId, base }`. Invalid → `handoff_invalid`; expired → `handoff_stale`.
- **AC-2**: Bot `/start` keyboard includes «Войти по ссылке» (`url` to `APP_ORIGIN/?handoff=…`) when `TELEGRAM_BOT_TOKEN` and `APP_ORIGIN` are set, plus «Открыть Mini App» `web_app`.
- **AC-3**: Web Bootstrap reads `?handoff=`, calls the endpoint, strips the query from the URL, then routes by `base` like other auth success. Failures map to Russian error screens for invalid/stale.
- **AC-4**: Successful auth consumes the token once (Valkey / replay store). A second POST with the same token fails as invalid or stale. TTL at most 10 minutes.
- **AC-5**: Zod contracts for request/response; domain unit tests for issue/verify; rate sensitive path stays behind global throttler. Secrets never leave the server. No change to Telegram Login PWA path except shared session cookie rules.
- **AC-6**: typecheck, depcruise, verify against AC-1…5. Document in CHANGELOG and auth AGENTS note.

## Decision

**Chosen option**: Signed bot handoff HMAC (`telegramId.exp.mac`) issued by the server for `/start`, one time consume on exchange, Mini App Bootstrap prefers handoff before initData when the query is present.

**Implementation skills**: `nestjs-auth` · `telegram-bots` · `telegram-miniapps` · `tdd`

## Feature design

### Scope boundaries

| In                                           | Out                                    |
| -------------------------------------------- | -------------------------------------- |
| Bot `/start` handoff URL + Mini App exchange | Replacing initData as the primary path |
| One time Valkey consume + 10m TTL            | Magic links by email/SMS               |
| Contracts + Bootstrap + bot keyboard         | Admin Login changes                    |

### API surface

| Endpoint                    | Method | Change                                     |
| --------------------------- | ------ | ------------------------------------------ |
| `/v1/auth/telegram/handoff` | POST   | `{ token }` → session + `{ userId, base }` |

### Value sourcing

| Value      | Source                                             |
| ---------- | -------------------------------------------------- |
| telegramId | Payload inside verified HMAC token                 |
| session    | Existing `SignInService` miniapp client cookie     |
| one time   | Valkey key `auth:handoff:<tokenHash>` set NX + TTL |

### Critical test scenarios

| Scenario                 | Expected                        | AC  |
| ------------------------ | ------------------------------- | --- |
| valid fresh token        | 200, session cookie, userId     | 1,4 |
| reused token             | 401 invalid/stale               | 4   |
| expired token            | 401 handoff_stale               | 1   |
| bad mac                  | 401 handoff_invalid             | 1   |
| Bootstrap with ?handoff= | strips query, lands by base     | 3   |
| /start without bot token | no handoff button, web_app only | 2   |

## Build plan

1. [x] Domain `issueBotHandoff` / `verifyBotHandoff` + unit tests → **AC-1**
2. [x] `MiniAppAuthService.authenticateHandoff` + controller `POST …/handoff` → **AC-1**
3. [x] One time consume in Valkey on success → **AC-4**
4. [x] Bot `/start` keyboard + copy → **AC-2**
5. [x] Web `authHandoff` + Bootstrap prefer query → **AC-3**
6. [x] Zod contracts + AGENTS note + CHANGELOG → **AC-5, AC-6**
7. [x] Verify + tests green → **AC-6**

## Consequences

**Positive**: Staging and broken initData clients can still sign in without weakening Telegram Login.

**Negative / tradeoffs**: Extra public auth endpoint; must stay one time and rate limited; link opens in external browser in some clients (still fine with cookie on `APP_ORIGIN`).

## Follow-up

- [ ] Optional deep link back into Telegram after handoff
- [ ] Tighter per IP throttle dedicated to handoff

## Rationale

See [rationale.md](./rationale.md).
