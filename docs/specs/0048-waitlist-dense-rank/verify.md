# Verify: waitlist dense rank · spec 0048

## API

- [x] DB ticket forced to `5` for sole waitlisted member → `GET /v1/home` and `GET /v1/events/:id` return `waitlistPosition: 1` → AC-2, AC-3
- [x] Unit: gapped tickets `[1,3,5]` → ranks 1,2,3 (`dense-waitlist-rank.test.ts`) → AC-1
- [x] Enrichment test: ticket 5 with peer ahead → slim `{ status: waitlisted, waitlistPosition: 2 }` → AC-2

## Commands

- [x] `pnpm --filter @lcc/server exec vitest run src/modules/events/domain/dense-waitlist-rank.test.ts src/modules/events/domain/list-registration.test.ts src/modules/events/application/events.service.test.ts` → AC-1…AC-5 (re-run after review nits: 38 passed)
- [x] `pnpm --filter @lcc/server typecheck` && `pnpm depcruise` → AC-5

## Acceptance-criteria coverage

AC-1 · AC-2 · AC-3 · AC-4 · AC-5
