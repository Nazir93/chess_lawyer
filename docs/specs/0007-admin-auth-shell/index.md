# 0007. Вход администратора и каркас админки

**Date**: 2026-11-26
**Status**: Accepted

## Summary

A01 на `admin.<домен>`: первый фактор Telegram Login (Q09), обязательный второй фактор TOTP + 10 резервных кодов, сессия `client=admin` в cookie `__Host-lcc_admin` (Strict, BR06). Без пройденной 2FA админ-API недоступен. Каркас навигации A02–A11 (заглушки). Аудит входа/выхода и MFA. Роли admin/superadmin уже из фичи 5.

## Requirements

**User stories**:

- Как администратор, я вхожу через Telegram Login, подтверждаю TOTP и вижу каркас админки.
- Как сервер, я не принимаю cookie Mini App/PWA на `/v1/admin/*` и требую `client=admin` + verified MFA.
- Как суперадмин при развёртывании, я включаю MFA по приглашённому `telegram_id` из `SUPERADMIN_TELEGRAM_IDS` / ролей.

**Acceptance criteria**:

- **AC-1**: `POST /v1/auth/admin/telegram/login` verifies Login Widget (same algorithm as 0006), upserts user, requires role `admin` or `superadmin` (else 403 `admin_forbidden`). Does **not** issue a full admin session yet.
- **AC-2**: If MFA not enrolled → 200 `{ status: "mfa_enrollment_required", enrollmentToken }` (Valkey TTL Assumed 10 min). Setup: `POST /v1/auth/admin/mfa/setup/start` → `{ otpauthUrl, secret }` (secret shown once); `POST .../setup/confirm` with TOTP → stores encrypted secret + 10 hashed backup codes, returns codes once.
- **AC-3**: If MFA enrolled → 200 `{ status: "mfa_required", mfaToken }` (Valkey). `POST /v1/auth/admin/mfa/verify` with TOTP or backup code → issues session `client=admin`, cookie `__Host-lcc_admin` HttpOnly Secure **SameSite=Strict**, TTL from BR06 (`absoluteHours`, `idleMinutes`). Backup code single-use.
- **AC-4**: SessionAuthProvider / admin guards: `/v1/admin/*` requires `AuthUser.client === "admin"` and MFA verified (no pending). App cookie `__Host-lcc_app` never authorizes admin routes (`AdminClientPolicy`).
- **AC-5**: Fail-counter (BR03) on MFA verify and login; lockout → 429. Audit: `ADMIN_SIGN_IN`, `ADMIN_SIGN_OUT`, `ADMIN_MFA_ENROLL`, `ADMIN_MFA_FAIL` (Assumed action codes).
- **AC-6**: Admin SPA (`apps/admin`): Login page (Telegram Widget) → MFA enroll or challenge → shell with nav placeholders (Заявки, Члены, Приглашения, Мероприятия, Результаты, Контент, Аудит, Настройки). `noindex`. Logout clears admin cookie.
- **AC-7**: BR06 applied only to admin sessions (8h / 30m idle Assumed from seed). App sessions stay 30d.
- **AC-8**: Tests: Login→enroll→verify; Login→TOTP→me/admin probe; wrong TOTP increments fail-counter; miniapp cookie rejected on `/v1/admin/*`; typecheck/depcruise green.

## Decision

**Chosen option**: Telegram Login first factor → Valkey short-lived tokens for enroll/MFA challenge → TOTP (otplib) + hashed backup codes in `admin_mfa` → dual cookie `__Host-lcc_admin` Strict with BR06, separate from `__Host-lcc_app`.

**Implementation skills**: `nestjs-auth` · `nestjs-feature` · `tdd` · `nestjs-testing`

## Feature design

### Flow

```
A01 Telegram Login Widget (admin origin)
  → POST /v1/auth/admin/telegram/login
  → not admin role → 403
  → no MFA row → enrollmentToken → setup UI → confirm → show backup codes → MFA verify
  → MFA enrolled → mfaToken → TOTP/backup UI → verify → Set-Cookie __Host-lcc_admin
  → Admin shell
```

### Cookies (dual)

| Cookie             | Client        | SameSite | TTL             |
| ------------------ | ------------- | -------- | --------------- |
| `__Host-lcc_app`   | miniapp / pwa | Lax      | BR05 (existing) |
| `__Host-lcc_admin` | admin         | Strict   | BR06            |

SessionAuthProvider reads the cookie matching the request host Assumed: `admin.` / `ADMIN_ORIGIN` → admin cookie; else app cookie. Sign-in with `client=admin` sets admin cookie only.

### Encryption

- TOTP secret at rest: AES-256-GCM with key from env `MFA_ENCRYPTION_KEY` (32 bytes base64).
- Backup codes: SHA-256 hash of `code + pepper` (or argon2id if already in stack); store array JSON.

### API

| Endpoint                                | Auth                   | Notes                               |
| --------------------------------------- | ---------------------- | ----------------------------------- |
| `POST /v1/auth/admin/telegram/login`    | Public                 | body Login Widget fields            |
| `POST /v1/auth/admin/mfa/setup/start`   | enrollmentToken        |                                     |
| `POST /v1/auth/admin/mfa/setup/confirm` | enrollmentToken + code | returns backup codes once           |
| `POST /v1/auth/admin/mfa/verify`        | mfaToken + code        | Set-Cookie admin                    |
| `POST /v1/auth/admin/logout`            | admin session          | 204                                 |
| `GET /v1/admin/session`                 | admin session          | `{ userId, roles }` smoke for shell |

### Admin UI shell

Nav items (disabled/placeholder until later features): Applications, Members, Invites, Events, Results, Content, Audit, Settings. Header: brand + sign out. Modern Heritage tokens from `@lcc/ui`.

### Value sourcing

| Value                 | Source                                          |
| --------------------- | ----------------------------------------------- |
| Login verify          | reuse `verifyTelegramLogin` (0006)              |
| Admin role            | `roles` table / PrincipalLoader                 |
| BR06                  | `settings.getBusinessRule("BR06")`              |
| TOTP                  | `otplib` authenticator                          |
| enrollment/mfa tokens | Valkey `auth:admin:enroll:` / `auth:admin:mfa:` |
| Cookie name           | `__Host-lcc_admin`                              |

## Build plan

1. [x] Domain TOTP + backup codes + encrypt helpers + tests → **AC-2**, **AC-8**
2. [x] Dual cookie / BR06 session issue for `client=admin` → **AC-3**, **AC-7**
3. [x] Admin auth HTTP (login, setup, verify, logout) + contracts + audit → **AC-1**–**AC-5**
4. [x] SessionAuthProvider host/cookie selection; admin session probe → **AC-4**
5. [x] Admin SPA: login, MFA, shell nav + i18n → **AC-6**
6. [x] Fail-counter on MFA; verify.md → **AC-5**, **AC-8**

## Consequences

**Positive**: Q09 satisfied; admin cookie isolation; MFA before any admin API.

**Negative / tradeoffs**: Dual cookie wiring is custom around Nest's single `cookieName`; enrollment tokens add Valkey dependency for admin login.

**Neutral**: Nav sections remain placeholders until features 8+.

## Follow-up

- [ ] Bind admin host only routes in Caddy (`admin.` → admin + `/api/v1/admin`)
- [ ] MFA recovery by superadmin reset
- [ ] CSRF double-submit if Strict cookie + SPA form posts need it (SameSite Strict reduces risk)

## Rationale

See [rationale.md](./rationale.md).
