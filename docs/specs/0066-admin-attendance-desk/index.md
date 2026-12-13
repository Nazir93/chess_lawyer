# 0066 · Admin attendance desk

**Status**: Superseded by [0072](../0072-admin-desk-for-pilot/index.md)  
**Date**: 2026-12-13  
**Authorized by**: customer request during /develop (admin daily-ops backlog)

## Owed decision

How rich the organizer desk may be beyond spec 0017 AC-2 (membership number + displayName only; no phone/telegram), and whether admin may manually promote waitlist / mark individual no_show outside `complete`.

## Assumption built on

- Desk UI stays within **0017**: check-in by `registrationId` or membership number, onsite register, participants list fields as today.
- No Telegram/phone on the desk until Q11/ПДн is revisited.
- Waitlist is visible with dense rank; **no** manual promote (FIFO offer flow stays automatic).
- Individual «Не пришёл» is **not** a separate write: no_show still lands on `complete` (BR11). Desk shows status only.
- CSV / print is client-side export of the same participant rows.
- Panel opens with scroll-into-view next to the event row context (not buried without focus).

## Code area

`apps/admin/src/features/events/` · `@lcc/i18n` admin strings · optional thin CSS in `apps/admin/src/styles.css`

## Requirements

- Open «Явка» → panel focused/scrolled into view with event title.
- Table of registered/attended/offered with one-click check-in (checkbox / button) by `registrationId`.
- Separate waitlist block with position.
- Onsite add by membership number retained.
- Export CSV of current rows for the registration desk.
- Organizers block unchanged except formatting.

## Ratify

This decision was recorded by /develop, not deliberated. Run `/architect admin attendance desk` to deliberate and ratify it. Until then it stays flagged as an owed decision; it does not block marking related work done.
