# 0069 · Admin human forms (no raw UUID/JSON)

**Status**: Superseded by [0072](../0072-admin-desk-for-pilot/index.md)  
**Date**: 2026-12-13  
**Authorized by**: customer request during /develop (admin daily-ops backlog)

## Owed decision

Whether BR field labels live only in i18n or also return from settings API. Whether organizer list DTO should include displayName server-side.

## Assumption built on

- Client `MemberPicker` over `GET /v1/admin/members` (active) for roles, event organizers, rating member filter.
- Tournament recalculate: select from admin events with `type=tournament` (event id = tournament id).
- Settings A11: typed forms per BR01–BR18 from known shapes; no raw JSON textarea for known codes.

## Code area

`apps/admin/src/features/members/MemberPicker.tsx` · `apps/admin/src/features/audit/BusinessRuleEditor.tsx` · Rating / Checkin / Audit pages · `@lcc/i18n`

## Ratify

Run `/architect admin human forms` to ratify. Until then flagged as Assumed.
