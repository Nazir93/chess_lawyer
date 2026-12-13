# 0068 · Admin invites desk polish

**Status**: Superseded by [0072](../0072-admin-desk-for-pilot/index.md)  
**Date**: 2026-12-13  
**Authorized by**: customer request during /develop (admin daily-ops backlog)

## Owed decision

Whether list rows should expose a re-issued deep link (would need a one-time secret store or re-issue API). Spec 0008 keeps plaintext code only on create.

## Assumption built on

- Copy code / PWA / Telegram links only in the post-issue panel (invites A05 and lead invite A12).
- List: status/kind filters, revoke with confirm, expandable redemptions resolved via catalog display name when allowed.
- Lead detail: RU status labels + same copy panel after «Выдать приглашение».

## Code area

`apps/admin/src/features/invites/` · `apps/admin/src/features/leads/` · `@lcc/i18n`

## Requirements

- Issue → copy links; revoke; show who redeemed.
- From lead → named invite with copyable links once.

## Ratify

Run `/architect admin invites desk` to ratify. Until then flagged as Assumed.
