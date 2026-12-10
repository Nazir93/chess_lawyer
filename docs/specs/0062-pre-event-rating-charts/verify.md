# Verify: 0062 pre event rating for evening charts

## Commands

- [x] `pnpm --filter @lcc/web test -- evening` → AC-1, AC-2, AC-4
- [x] `pnpm --filter @lcc/server test -- standings-enrichment` + `rating-read` → AC-3
- [x] `pnpm --filter @lcc/web typecheck` + `pnpm --filter @lcc/server typecheck` + `pnpm run depcruise` → AC-3

## Acceptance-criteria coverage

- AC-1 met · AC-2 met · AC-3 met · AC-4 met
