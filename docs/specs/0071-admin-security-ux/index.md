# 0071 · Admin erasure, audit polish, URL routing

**Status**: Superseded by [0072](../0072-admin-desk-for-pilot/index.md)  
**Date**: 2026-12-13  
**Authorized by**: customer request during /develop (admin daily-ops backlog)

## Owed decision

Whether AUDIT_READ stays in the glossary for forensic tooling (still excluded from default list). Full erasure anonymization pipeline vs status workflow UI only.

## Assumption built on

- Hash routes `#/section` and `#/audit/erasure`, `#/events/:id`, `#/results/:id`.
- `GET /v1/admin/audit` no longer writes AUDIT_READ; default list excludes historical AUDIT_READ; optional `from`/`to` filters.
- Erasure tab: empty state + RU statuses; existing patch actions.
- Nav badges from dashboard KPIs / lead_new actions; clickable dashboard KPI cards.

## Code area

`apps/admin` shell/audit/dashboard · `apps/server` audit controller · `@lcc/i18n`

## Ratify

Run `/architect admin security ux` to ratify. Until then flagged as Assumed.
