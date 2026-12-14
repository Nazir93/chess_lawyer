# 0070 · Admin rating board, broadcasts, event duplicate

**Status**: Superseded by [0072](../0072-admin-desk-for-pilot/index.md)  
**Date**: 2026-12-13  
**Authorized by**: customer request during /develop (admin daily-ops backlog)

## Owed decision

Swiss/round-robin auto-pairing and Buchholz. Broadcast audience segments and scheduled send. Event cover upload on create (cover exists on venue/list DTO only today).

## Assumption built on

- Rating A-page: primary `GET /v1/ratings` leaderboard; ledger remains secondary; recalculate confirms by tournament title.
- Broadcast: live preview, confirm all-active send, `POST /v1/admin/broadcasts/test` → outbox with `onlyUserIds=[actor]`.
- Event duplicate: client prefills create form (new draft); dates cleared.
- Results: CSV template download; pairing deferred.

## Code area

`apps/admin` rating/content/events/results · `notifications` broadcast test · `@lcc/i18n`

## Ratify

Run `/architect admin tournaments comms` to ratify. Until then flagged as Assumed.
