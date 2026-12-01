# Verify: S08/S09 visual parity · spec 0045

## UI

- [ ] S08 list header shows bell; tap opens inbox → AC-1
- [ ] While loading list, two skeleton cards visible → AC-2
- [ ] Filter button opens sheet; pick type closes sheet and filters → AC-3
- [ ] Upcoming `registration_closed` shows status badge → AC-4
- [ ] S09 description / map live in home-card sections → AC-5
- [ ] S09 no-shows use home-standings row list → AC-6

## Commands

- [ ] `pnpm --filter @lcc/web exec vitest run src/features/events/event-list-chrome.test.ts` → AC-4, AC-7
- [ ] `pnpm --filter @lcc/web typecheck` && `pnpm run depcruise` → AC-7

## Acceptance-criteria coverage

AC-1 · AC-2 · AC-3 · AC-4 · AC-5 · AC-6 · AC-7
