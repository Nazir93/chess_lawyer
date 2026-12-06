# Verify: MVP UI polish · spec 0035

## UI / manual

- [x] Home nextEvent renders EventCard + Записаться → AC-1
- [x] Events past list shows EventCard / Открыть + spots → AC-2
- [x] Completed detail standings use StandingsRow with medals → AC-3
- [ ] Rating rows show Avatar + delta tone (spot check) → AC-4
- [ ] Profile/catalog games use GameRow → AC-5

## Commands

- [x] `pnpm --filter @lcc/web typecheck` → clean → AC-6
- [x] `pnpm depcruise` → clean → AC-6
- [x] `pnpm --filter @lcc/web test -- src/features/rating` → pass → AC-4

## Acceptance-criteria coverage

AC-1…AC-3 observed in browser; AC-4/AC-5 covered by code wiring + unit tone test; AC-6 tooling green.
