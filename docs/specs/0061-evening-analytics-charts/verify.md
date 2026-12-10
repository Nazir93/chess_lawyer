# Verify: 0061 evening analytics charts

## UI / manual

- [x] Completed S09 with standings shows histogram + scatter under evening stats → AC-4 (wired in `EventsScreen` under `MetricTiles`; live seed visual still optional on staging)
- [x] Empty / few games: scatter may be empty; histogram still shows bands → AC-2, AC-3 (helpers + `StrengthScatter` empty label)
- [x] MetricTiles unchanged → regression

## Commands

- [x] `pnpm --filter @lcc/web test -- evening` → AC-1
- [x] `pnpm --filter @lcc/web typecheck` + `pnpm run depcruise` → AC-5

## Acceptance-criteria coverage

- AC-1 met (unit tests) · AC-2 met (band helper + tests) · AC-3 met (scatter ≥3 games) · AC-4 met (UI + i18n + SVG) · AC-5 met (typecheck + depcruise)
