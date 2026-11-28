# Verify: LCC Rating · spec 0026

## Commands

- [x] `vitest` `src/modules/rating` → 8 passed (5 Elo examples + service) → AC-1, AC-2
- [x] `tsc --noEmit` server + admin (after contracts/i18n build) → clean
- [x] `pnpm depcruise` → green
- [x] `pnpm contracts:openapi` → up to date

## Surfaces

- [x] `domain/elo.ts` batch Elo + forfeit skip → AC-1, AC-2
- [x] Outbox `tournament.published` / `tournament.corrected` / `membership.granted` → poller writes `rating_ledger` + `member_ratings` → AC-3, AC-4
- [x] Admin `GET /v1/admin/rating/ledger` + `POST /v1/admin/rating/recalculate` + audit `RATING_RECALCULATE` → AC-5
- [x] Admin A09 `RatingPage` nav → AC-5

## Live

- [x] `node scripts/verify-rating.mjs` against API `:3001` (DEV session as admin cookie)
  - empty ledger → 200
  - seeded rated game (equal 1200, white wins) → ledger Δ +20 / −20, ratings 1220 / 1180, `lcc-elo-v1`
  - recalculate → 200 + audit row

## AC coverage

AC-1…AC-5 met.
