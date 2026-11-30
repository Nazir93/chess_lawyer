# Verify: home/list registration + hostName · spec 0043

## Commands

- [x] `pnpm --filter @lcc/server exec vitest run src/modules/events/domain/host-name.test.ts src/modules/events/application/events.service.test.ts` → pass
- [x] `pnpm --filter @lcc/web exec vitest run src/features/events/event-card-cta.test.ts` → pass
- [x] `pnpm --filter @lcc/web typecheck` / `pnpm --filter @lcc/server typecheck` → clean
- [x] `pnpm depcruise` → clean
- [x] `pnpm contracts:openapi` → up to date

## UI / manual

- [ ] Home nextEvent: не записан → «Записаться»; записан → «Открыть»; hostName если есть → AC-4
- [ ] Events upcoming: то же; registration_closed / после cutoff → «Открыть» → AC-4
- [ ] Admin list не ломается (myRegistration null) → AC-3

## Acceptance-criteria coverage

AC-1…AC-6 covered by unit + typecheck; UI ticks pending live rebuild.
