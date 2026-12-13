# 0064. Admin password login

**Status**: Assumed  
**Authorized by**: customer request 2026-12-11 (Telegram Login Widget blocked: Bot domain invalid on `admin.lawyerchess.com`)  
**Owed decision**: Ratify vs Q09 (Telegram Login first factor) — password becomes primary admin factor; Telegram Login optional secondary.

## Summary

Admins sign in with login + password, then the existing TOTP / backup MFA. Identity stays the club `users` row (telegram_id for RBAC and audit). The Telegram Login Widget is no longer required to open the admin SPA.

## Requirements

- **AC-1**: `POST /v1/auth/admin/password/login` with `{ login, password }` returns the same MFA challenge shapes as Telegram login (`mfa_required` | `mfa_enrollment_required`), or `admin_forbidden` / `login_invalid` / `rate_limited`.
- **AC-2**: Password verified with timing-safe hasher; unknown login takes the same path as wrong password.
- **AC-3**: Only users with admin client access (global admin/superadmin or organizer) may proceed after password check.
- **AC-4**: Admin SPA login screen offers password fields as primary CTA; Telegram widget is hidden or behind a secondary disclosure.
- **AC-5**: Bootstrap: env `ADMIN_BOOTSTRAP_LOGIN` + `ADMIN_BOOTSTRAP_PASSWORD` upserts credentials for the first id in `SUPERADMIN_TELEGRAM_IDS` when that user exists (staging/local only if `APP_ENV` is local|staging).

## Decision

Password is the first factor for admin web. MFA (existing `admin_mfa`) stays mandatory. Telegram Login may remain for later when BotFather domain works; not required for MVP ops on `lawyerchess.com`.

## Build plan

1. Table `admin_credentials` (user_id PK, login unique, password_hash, updated_at).
2. Auth application method + HTTP route + fail counter reuse.
3. AdminGate password form + i18n.
4. Staging bootstrap env + migrate.

## Consequences

- Admins need a login string and password out of band (handoff / env bootstrap).
- Q09 partially superseded for admin web first factor (Assumed until ratified).

## Follow-up

- Superadmin UI to set/reset peer passwords.
- Ratify Q09 update in open-questions.md.

## Rationale

See [rationale.md](./rationale.md).
