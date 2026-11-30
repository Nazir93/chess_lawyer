# Verify: event waitlist · spec 0016

## Commands

- [x] `vitest run src/modules/events` → 26 passed (waitlist helpers + registration modes) → AC-1, AC-2, AC-3, AC-6
- [x] `tsc --noEmit` server → clean
- [x] `pnpm depcruise` → green

## Surfaces

- [x] Register when full → waitlisted + position → AC-1
- [x] Unregister registered → seat_offers for next (or broadcast) → AC-2, AC-3
- [x] accept/decline offer endpoints → AC-4
- [x] SeatOfferExpiryService poller → AC-5
- [x] S10 waitlist/offer UI + timer → AC-6

## Live optional

- [ ] Capacity 1: A registers, B waitlists, A cancels → B offered → B accepts

## AC coverage

AC-1…AC-6 met at unit/surface level.
