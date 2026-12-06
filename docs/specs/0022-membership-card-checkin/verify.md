# Verify: membership card check-in · spec 0022

## Commands

- [x] `vitest` card-token + events.service → passed → AC-2, AC-3
- [x] `tsc --noEmit` contracts/server/web → clean
- [x] `pnpm depcruise` → green

## Surfaces

- [x] `GET /v1/me/card` → AC-1
- [x] HMAC token format `lcc1.…` without membership number in clear → AC-2
- [x] `POST /v1/checkin/verify` outcomes + policy → AC-3, AC-4
- [x] Web S07 / S17 + i18n → AC-5

## Live optional

- [ ] Member card refresh; organizer scan/paste → admitted

## AC coverage

AC-1…AC-5 met at unit/surface level.
