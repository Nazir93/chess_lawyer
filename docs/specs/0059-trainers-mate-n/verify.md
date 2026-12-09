# Verify: 0059 trainers mate in N

## UI / manual

- [ ] Hub shows «Мат в N»; open mode → AC-1
- [ ] Correct first ply → opponent reply appears; finish mate → next or end → AC-2, AC-3
- [ ] Wrong ply stays; Skip advances → AC-2
- [ ] Back returns to hub; Sprint / Mate in 1 still work → AC-1, AC-4

## Commands

- [x] `pnpm --filter @lcc/web test -- mate-n` (or trainers) → AC-6
- [x] `pnpm --filter @lcc/web typecheck` + `pnpm run depcruise` → AC-5

## Acceptance-criteria coverage

- AC-1 … · AC-2 … · AC-3 … · AC-4 … · AC-5 … · AC-6 …
