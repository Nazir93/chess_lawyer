# Rationale: 0007 Admin auth shell

## Context

Q09 decided: Telegram Login + TOTP (+ backup codes), not Telegram OTP as 2FA. Spec 0004 reserved `__Host-lcc_admin` Strict and BR06. Schema `admin_mfa` already exists empty of application code. Admin SPA is a scaffold.

## Options considered

### Second factor

1. **TOTP + backup codes (chosen)** — Q09 default; channel separation from Telegram.
2. **Telegram message OTP** — rejected in Q09 (same channel as first factor).
3. **WebAuthn only** — stronger but higher support cost for MVP admins.

### Cookie

1. **Dedicated `__Host-lcc_admin` Strict (chosen)** — 0001/0004; isolates admin from app WebViews.
2. **Reuse `__Host-lcc_app`** — simpler Nest config; fails AdminClientPolicy intent and Strict requirement.

### MFA pending mechanism

1. **Valkey enrollment/mfa tokens before session (chosen)** — no half-open admin cookie until TOTP succeeds.
2. **Nest MFA pending session cookie immediately** — risks Strict cookie existing before 2FA on stolen browser.

## Rationale

Keeping the admin cookie unissued until MFA verify matches «без второго фактора в админку не попасть». Reusing Login Widget verify from 0006 avoids a third HMAC. otplib is the standard Node TOTP choice alongside the existing `admin_mfa` columns.

## References

- Q09 in open-questions.md
- TZ A01, BR06
- Spec 0004 sessions / AdminClientPolicy
- Spec 0006 Telegram Login verify
