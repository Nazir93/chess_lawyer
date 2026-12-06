# Verify: waitlist card position · spec 0046

## API

- [x] `EventListRegistration` on `GET /v1/home` and `GET /v1/events?tab=upcoming` includes `waitlistPosition` → AC-1
- [x] Waitlisted member (demo `9000000004` after fill): `{ status: "waitlisted", waitlistPosition: 1 }` on home and list → AC-2
- [x] Registered member: `{ status: "registered", waitlistPosition: null }` → AC-1, AC-2
- [x] Admin events list keeps `myRegistration` null → AC-2

## UI

- [x] Home EventCard CTA shows `Лист · место 1` for waitlisted caller → AC-3
- [x] Events list EventCard CTA same copy → AC-3
- [x] After SW cache clear + rebuilt `apps/web/dist` → AC-3

## Commands

- [x] `pnpm --filter @lcc/server exec vitest run src/modules/events/domain/list-registration.test.ts src/modules/events/application/events.service.test.ts` → AC-4
- [x] `pnpm --filter @lcc/web exec vitest run src/features/events/event-card-cta-label.test.ts` → AC-4
- [x] `pnpm --filter @lcc/server typecheck` && `pnpm --filter @lcc/web typecheck` && `pnpm depcruise` → AC-4

## Acceptance-criteria coverage

AC-1 · AC-2 · AC-3 · AC-4
