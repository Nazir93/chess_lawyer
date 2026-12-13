# 0067 · Admin member dossier and list search

**Status**: Superseded by [0072](../0072-admin-desk-for-pilot/index.md)  
**Date**: 2026-12-13  
**Authorized by**: customer request during /develop (admin daily-ops backlog)

## Owed decision

Whether admin member detail is a dedicated admin DTO (joins application, payments, invite lineage, internal notes) or a composition of membership + catalog/profile reads. Also whether admin notes and dues are in MVP schema.

## Assumption built on

- List: server `status` filter (already on `GET /v1/admin/members`) plus client search by display name / LCC number on the loaded page; «load more» remains cursor pagination.
- Detail: membership row from `GET /v1/admin/members/:id` plus optional `GET /v1/catalog/members/:userId` for profession / specialization / telegram / rating / history when the catalog policy allows the admin principal.
- No new tables for admin notes or dues in this slice.
- Status labels and dates use existing i18n / Moscow formatters.
- Restore for suspended stays as today.

## Code area

`apps/admin/src/features/members/` · `@lcc/i18n` · optional catalog read from admin client

## Requirements

- Search box + status filter on the members list.
- Detail shows RU status, dates, restore/suspend/terminate, plus catalog fields when available.
- Empty / error states unchanged in meaning.

## Ratify

Run `/architect admin member dossier` to ratify. Until then flagged as Assumed.
