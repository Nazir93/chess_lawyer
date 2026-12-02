# Verify: offered CTA on list cards · spec 0049

## API

- [x] Forced registration `offered` + pending `seat_offers` → `GET /v1/events?tab=upcoming` returns slim `myRegistration: { status: offered, waitlistPosition: null, offerExpiresAt: <ISO> }` → AC-1, AC-2
- [x] Same member on `GET /v1/home` upcomingEvents carries the same slim fields → AC-1, AC-2
- [x] Unit: `toListRegistration` offered with/without expiry; waitlisted ignores expiry → AC-1, AC-5
- [x] Unit: `eventCardCtaLabel` offered with remaining time / missing / expired / cancelled → AC-3, AC-4

## Commands

- [x] `pnpm --filter @lcc/server exec vitest run src/modules/events/domain/list-registration.test.ts src/modules/events/application/events.service.test.ts` → AC-1, AC-2, AC-5
- [x] `pnpm --filter @lcc/web exec vitest run src/features/events/event-card-cta-label.test.ts` → AC-3, AC-4
- [x] `pnpm --filter @lcc/server typecheck` && `pnpm --filter @lcc/web typecheck` && `pnpm depcruise` → AC-5

## Acceptance-criteria coverage

AC-1 · AC-2 · AC-3 · AC-4 · AC-5
