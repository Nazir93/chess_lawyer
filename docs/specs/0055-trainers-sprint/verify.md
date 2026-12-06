# Verify: 0055 trainers sprint

## Commands

- [x] `pnpm --filter @lcc/web test -- src/features/trainers` — solution, sprint advance/finish, fen, elapsed, bank sanity → AC-4, AC-6
- [x] `pnpm --filter @lcc/i18n build` + `pnpm --filter @lcc/web typecheck` green → AC-5
- [x] `pnpm depcruise` green → AC-5
- [x] No new routes under `packages/contracts` / OpenAPI for trainers → AC-5

## UI / code surface

- [x] Home Now: CTA `now.openSprint` → `SprintScreen` (with clock; not a 5th tab) → AC-1
- [x] `SPRINT_BANK` length 12; legal FEN + mating `solutionUci`; Assumed fictional → AC-2
- [x] Sprint: timer, progress, board, skip/quit, finished summary; `AppHeader` `onBack` + Telegram BackButton via `bindClockChrome` → AC-3
- [x] Correct via strict UCI normalize equality; wrong stays; board keyed by puzzle id → AC-4
- [x] Strings in `@lcc/i18n` (`now.*` + `trainers.*` incl. `boardLabel`); CSS uses theme tokens; no club logos → AC-5

## Acceptance-criteria coverage

- AC-1 pass · AC-2 pass · AC-3 pass · AC-4 pass · AC-5 pass · AC-6 pass

## Notes

Client-only Tracer Bullet. Review majors (illegal bank, missing Back) fixed before merge. Staging UI smoke on `web:sslip` after deploy.
