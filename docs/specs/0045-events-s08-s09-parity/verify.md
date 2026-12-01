# Verify: S08/S09 visual parity · spec 0045

## UI

- [x] S08 list header shows bell; tap opens inbox → AC-1 _(code: AppHeader onBell)_
- [x] While loading list, two skeleton cards visible → AC-2 _(code + loading init)_
- [x] Filter button opens sheet; pick type closes sheet and filters → AC-3 _(FilterSheet)_
- [x] Upcoming `registration_closed` shows status badge → AC-4 _(unit + statusSlot)_
- [x] S09 description / map live in home-card sections → AC-5 _(code)_
- [x] S09 no-shows use home-standings row list → AC-6 _(code)_

## Commands

- [x] `pnpm --filter @lcc/web exec vitest run src/features/events/event-list-chrome.test.ts` → AC-4, AC-7
- [x] `pnpm --filter @lcc/web typecheck` && `pnpm run depcruise` → AC-7

## Acceptance-criteria coverage

AC-1 · AC-2 · AC-3 · AC-4 · AC-5 · AC-6 · AC-7
