# Verify: 0061 evening analytics charts

## UI / manual

- [ ] Completed S09 with standings shows histogram + scatter under evening stats → AC-4
- [ ] Empty / few games: scatter may be empty; histogram still shows bands → AC-2, AC-3
- [ ] MetricTiles unchanged → regression

## Commands

- [ ] `pnpm --filter @lcc/web test -- evening` → AC-1
- [ ] `pnpm --filter @lcc/web typecheck` + `pnpm run depcruise` → AC-5

## Acceptance-criteria coverage

- AC-1 … · AC-2 … · AC-3 … · AC-4 … · AC-5 …
