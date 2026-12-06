# 0005 Rationale: Вход в Mini App

## Context

Фича 5 дала сессии и RBAC без Telegram. Срез 1 начинается с настоящего входа Mini App (UC01 / S01 / S02). ТЗ и 0001 требуют серверной проверки initData, BR04, запрет Unsafe, cookie `__Host-lcc_app`, возможный Bearer fallback если WebView не держит cookie.

## Options considered

### Option 1: HMAC bot-token verify + session cookie + replay in Valkey (chosen)

**Pros**: Matches telegram-miniapps skill; one verify endpoint; reuses feature 5 sessions; replay closes BR04 long window.  
**Cons**: Needs bot token on API; Valkey required for auth path.

### Option 2: Ed25519 third-party verify

**Pros**: No bot token on API.  
**Cons**: Extra keys/env; skill says use only when token cannot be held. We hold the token for the bot anyway.

### Option 3: Short-lived JWT only, no cookie

**Pros**: Avoids WebView cookie issues.  
**Cons**: Diverges from 0001/0004 cookie model; harder CSRF story for later forms.

## Rationale

Option 1. Aligns with 0001, 0004, TZ §14–15, and the initData skill. Replay on Telegram `hash` (not raw string) closes reorder/re-encode bypass. Idempotent re-issue + me-first client avoids locking users out on WebView reload. Valkey chosen over Postgres for TTL NX; 0001 follow-up “hash in DB” treated as satisfied by Valkey keyed store (same security goal). Bearer deferred until probe fails.

## Cross check (2026-11-26)

Gaps on replay key, reload lockout, store choice, auth_date skew, env, settings port, errors, blocked users, routing, CSP owner closed in `index.md` with Assumed values where noted.

## References

**Project sources**:

- `docs/product/tz.md` §14 auth endpoints, BR04, security initData rules
- `docs/specs/0001-stack-and-architecture/index.md` cookies, CSP, feature 6 probe
- `docs/specs/0004-access-rbac-privacy/index.md` sessions, principal
- `docs/scope/joining.md` feature 6 Done when
- `.agents/skills/telegram-miniapps/references/initdata-verification.md`
