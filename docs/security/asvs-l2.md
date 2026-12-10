# OWASP ASVS 4.0.3 Level 2 — Lawyer Chess Club

Seed checklist for feature 5 (access / RBAC / privacy). Controls map to ASVS **4.0.3** Level 2. “Closed in feature 5” means implemented or explicitly stubbed with a follow-up feature.

| ASVS id (4.0.3) | Topic                                                      | Status in feature 5                                                                                                                | Follow-up                             |
| --------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| V2.2 / session  | Session token in HttpOnly Secure cookie; server-side store | Done (`__Host-lcc_app`, Postgres `auth_sessions`)                                                                                  | Admin `__Host-lcc_admin` in feature 7 |
| V2.3            | Session revoke on logout / privilege change                | Partial (store revoke + principal re-read; erasure in_progress calls signOutEverywhere; membership suspend hooks in later feature) | Telegram login 6/29; suspend hooks 20 |
| V3.1            | Re-auth for sensitive ops                                  | Partial (RBAC only)                                                                                                                | Admin 2FA feature 7                   |
| V4.1            | Access control enforced server-side                        | Done (Nest authorization default-deny + matrix)                                                                                    | Wire each slice’s routes              |
| V4.2            | Principle of least privilege / scoped organizer            | Done (event scope in matrix)                                                                                                       | —                                     |
| V5.1            | Input validation                                           | Partial (Zod on dev issuer)                                                                                                        | Per-route Zod in later features       |
| V7.1            | Log security events without PII in bodies                  | Done (audit writer; metadata ids only)                                                                                             | Redaction job feature 26              |
| V8.1            | Sensitive data protection / PII minimization               | Done (no extra fields; Q01 operator FIO set)                                                                                       | Enable leads when ops flips flag      |
| V9.1            | Communication security (TLS)                               | Infra (Caddy)                                                                                                                      | Staging/prod verify feature 27        |
| V11.1           | Rate limiting on auth-sensitive paths                      | Partial (fail-counter domain + Valkey port)                                                                                        | Wire invite/leads routes 8/33         |
| V13.1           | API generic error shape                                    | Existing `ErrorBodySchema`                                                                                                         | Expand with requestId filter          |

## How to update

When a later feature closes a row, change Status and point Follow-up to done. Q01 operator FIO recorded 2026-12-10 (Асланов Назир Имамудинович).
