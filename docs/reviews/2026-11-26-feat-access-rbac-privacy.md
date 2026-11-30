# Review: доступ, роли и защита ПДн (feature 5)

**Date**: 2026-11-26  
**Branch**: `feat/access-rbac-privacy`  
**Model**: fresh (not the author)  
**Verdict**: fix-then-ship → criticals addressed in-session

## Critical (addressed)

1. Admin routes + app cookie — `AuthUser.client` from session; `auditRead` requires `client=admin`.
2. Audit same transaction — `AuditWriter.write(input, tx)` used from consents/erasure.
3. Admin erasure queue stub — `GET/PATCH /v1/admin/erasure-requests`; revoke sessions on `in_progress`. ASVS V2.3 marked Partial.

## Major (open / follow-up)

- Consent/erasure race → ON CONFLICT; Zod → 400 filter
- Audit cursor keyset; append-only REVOKE migration
- SUPERADMIN_TELEGRAM_IDS bootstrap; Valkey throttler store; trust proxy
- `__Host-lcc_admin` Strict cookie (feature 7)
- HTTP/integration tests beyond domain

## Nit

- Dev issuer always registered (403 when off); hard-coded BR values until settings reader

Full critique retained in agent transcript for this review pass.
