# 0004 Verify checklist

## Commands / tests

- [x] Principal precedence table tests (blocked, suspended, rejected cooldown, active+roles) → AC-1, AC-9
- [x] Full matrix policy decision tests including organizer scope miss → AC-2, AC-9
- [ ] Closed route without policy fails boot or returns deny → AC-2 (AuthorizationModule default-deny active; no dedicated boot assertion run)
- [x] Cookie `__Host-lcc_app` HttpOnly Secure SameSite=Lax observed on POST `/v1/dev/sessions` → AC-3 (`__Host-lcc_admin` Follow-up feature 7)
- [ ] Concurrent revoke vs sliding renew: revoked never extends → AC-9 (store soft-revoke implemented; dedicated race test not run)
- [x] BR03 fail-counter blocks 6th failure (unit) → AC-4
- [x] Audit GET forbidden to visitor (403); consent POST writes; Throttler headers present → AC-5 / AC-4
- [x] Consent POST stores version; privacy_documents seeded with operator placeholder → AC-6
- [x] Erasure request creates row with dueAt; no foreign hard-delete → AC-7
- [x] `docs/security/asvs-l2.md` exists (ASVS 4.0.3 L2) with feature 5 basics checked → AC-8
- [x] Boot/env fails if `DEV_SESSION_ISSUER=1` and `APP_ENV=production` (unit) → AC-9
- [x] typecheck/lint/depcruise green → AC-9

## Manual

- [x] `/v1/me` with dev session returns principal shape from contracts (visitor base for new telegram id)
- [x] Policy-probe: visitor `events.register` false, `invites.activate` true
- [x] `LEADS_PUBLIC_ENABLED` defaults false while Q01 open (env schema default)
