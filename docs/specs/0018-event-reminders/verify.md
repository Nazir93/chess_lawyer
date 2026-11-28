# Verify: event reminders · spec 0018

## Commands

- [x] `vitest run` notifications domain + BR17 schema/seed → passed → AC-4, AC-5, AC-7
- [x] `tsc --noEmit` server → clean
- [x] `pnpm depcruise` → green

## Surfaces

- [x] EventOutboxConsumer dispatches registration / seat_offer / cancel / update / reminder → AC-1, AC-2
- [x] `event.updated` outbox on start/venue change → AC-3
- [x] EventReminderService + `listReminderDue` + BR17 → AC-4
- [x] `GET/PATCH /v1/me/notification-prefs` + home toggle → AC-5
- [x] Push rows skipped (no feature 30) → AC-6

## Live optional

- [ ] Register → bot message; cancel event → participant bot; prefs off → no reminder bot

## AC coverage

AC-1…AC-7 met at unit/surface level.
