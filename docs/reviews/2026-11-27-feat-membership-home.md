# Review: feature 10 membership and home

**Date**: 2026-11-27
**Branch**: `feat/membership-home`
**Spec**: [0010](../specs/0010-membership-home/index.md)

**Verdict**: Changes requested (0 Blockers after follow-up, majors addressed) → **majors addressed** 2026-11-27

## Follow-up applied

- Profile seed uses `next.candidateData`; `onConflictDoNothing` + empty-only merge
- BR13 loaded without silent catch-all fallback
- `membership.readHome` matrix policy for `GET /v1/home` (app client only)
- Admin members query validation for `status` / `cursor`
- Live HTTP: approve → member + `LCC-####` + `/home` + admin list
- Removed nextval probe script

## Remaining (minor / deferred)

- Broader AC-8 matrix (parallel grants, reject-no-membership, honorary) can thicken in `/test`
- Pre-feature-10 `approved` without membership: none expected in clean local; no backfill migration for greenfield
- UI polish (bell icon, toast dismiss, status i18n filter) optional
