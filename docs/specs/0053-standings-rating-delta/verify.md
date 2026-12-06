# Verify: standings rating delta · spec 0053

## Commands

- [x] Zod `ratingDelta` on standing row; contracts build → AC-1
- [x] Unit: deltas batch + no-run null + unrated skips ledger → AC-2, AC-3, AC-5
- [x] Live `GET …/standings` on demo rated evening: `ratingDelta` ±20 with ratings → AC-2
- [x] `StandingsRow` Δ tone + aria-label; S09 wires formatters → AC-4
- [x] typecheck + depcruise → AC-5

## Acceptance-criteria coverage

- AC-1 ✅ · AC-2 ✅ · AC-3 ✅ · AC-4 ✅ · AC-5 ✅

## Evidence (2026-12-06 local)

- Standings `Анна` rating 1220 / Δ +20; `Кирилл` 1180 / Δ −20
- vitest standings-enrichment + rating-read green
