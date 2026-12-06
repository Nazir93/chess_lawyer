# Verify: клубный рейтинг и профиль · spec 0027

## Commands

- [x] `vitest` rating service + elo + i18n (no FIDE/FSHR claim) → passed
- [x] `tsc --noEmit` server + web (after contracts/i18n build) → clean
- [x] `pnpm depcruise` → green (profiles does not import rating)
- [x] `pnpm contracts:openapi` → up to date

## Surfaces

- [x] `GET /v1/ratings` leaderboard + mask fields → AC-1, AC-3
- [x] `delta` from latest rated tournament run → AC-2
- [x] Catalog detail + profile `MemberRatingSummary` + history → AC-4
- [x] `GET /v1/home` myRating + recentResults → AC-5
- [x] Web S12 `RatingScreen`, S13 via catalog detail, S06/S15 blocks + i18n → AC-6

## Live

- [x] `node scripts/verify-club-rating.mjs` against API `:3001` (DEV session miniapp)
  - leaderboard ranks 1..n, rating/Δ/provisional for seeded Elo +20/−20
  - home.myRating matches profile.rating (1220, Δ 20, W1)
  - recentResults top-2 from Rating Verify
  - catalog detail returns rating + tournamentHistory + games

## AC coverage

AC-1…AC-6 met (API live; UI surfaces present in web).
