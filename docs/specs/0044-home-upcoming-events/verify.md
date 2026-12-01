# Verify: Home upcoming events · spec 0044

## API

- [x] `GET /v1/home` body has `sections.upcomingEvents` array (no `nextEvent`) → AC-1, AC-2
- [x] With 0 published future events → `upcomingEvents: []` → AC-2 _(unit `listUpcomingSummaries returns empty`)_
- [x] With ≥3 published future → length ≤ 3, ordered by startAt ascending → AC-2 _(unit limit/order; live demo had 1)_
- [x] Item fields include `status`, `cutoffAt`, `hostName`, `myRegistration` → AC-2

## UI

- [x] Home shows multiple EventCards when API returns >1 → AC-3 _(code maps `upcoming.map`; live had 1 card)_
- [x] Empty copy when array empty → AC-3 _(branch `upcoming.length === 0`)_
- [x] CTA still via `showEventRegisterCta` (register vs open) → AC-3

## Commands

- [x] `pnpm --filter @lcc/server exec vitest run src/modules/events/application/events.service.test.ts` → AC-4
- [x] `pnpm --filter @lcc/server typecheck` && `pnpm --filter @lcc/web typecheck` → AC-4

## Acceptance-criteria coverage

AC-1 · AC-2 · AC-3 · AC-4
