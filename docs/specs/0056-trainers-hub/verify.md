# Verify: 0056 trainers hub

## Commands

- [x] `pnpm --filter @lcc/web exec vitest run src/features/trainers` — 9 tests (incl. mate1 via sprint machine) → AC-4, AC-6
- [x] `pnpm --filter @lcc/web typecheck` + `pnpm depcruise` green → AC-5
- [x] No new OpenAPI paths → AC-5

## UI / code surface

- [x] Home Now: `now.openTrainers` → `TrainersFlow` hub → AC-1
- [x] Hub lists Sprint + Mate in 1; AppHeader + Telegram Back → AC-2
- [x] Mode screens Back → hub (`TrainersFlow`) → AC-3
- [x] Mate in 1: same board/UCI, no sprint timer label → AC-4
- [x] i18n `trainers.*` / `now.openTrainers`; reuse bank/board → AC-5

## Acceptance-criteria coverage

- AC-1 pass · AC-2 pass · AC-3 pass · AC-4 pass · AC-5 pass · AC-6 pass
