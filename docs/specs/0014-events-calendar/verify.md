# Verify: events calendar · spec 0014

## Commands

- [x] `pnpm --filter @lcc/server exec vitest run src/modules/events src/modules/access/domain/policies.test.ts` → 24 passed (status, regulation, ics, service, events.manage) → AC-1, AC-2, AC-4, AC-6, AC-7
- [x] `pnpm --filter @lcc/contracts build && pnpm --filter @lcc/i18n build` + `tsc --noEmit` on server/web/admin → clean → AC-7
- [x] `pnpm depcruise` → no violations; membership→events, events↛membership → AC-5, AC-7

## Surfaces built

- [x] Admin `POST/GET/PATCH /v1/admin/events`, `…/publish|cancel|complete` → AC-1, AC-2
- [x] Member `GET /v1/events`, `GET /v1/events/:id`, `GET …/calendar.ics` → AC-3, AC-4
- [x] Home merges `sections.nextEvent` via EventsService → AC-5
- [x] Admin A06 `EventsPage`, Web S08/S09 `EventsScreen`, i18n, contracts → AC-7
- [x] Outbox `event.cancelled` + EventOutboxConsumer ack → AC-2

## UI / live (optional)

- [ ] Admin: create draft on venue → publish → member calendar shows it → AC-1, AC-3
- [ ] Cancel with reason → outbox row → AC-2
- [ ] ICS download opens as text/calendar → AC-4
- [ ] Home nextEvent card after publish → AC-5

## Acceptance-criteria coverage

- AC-1 met (create + policies + unit) · AC-2 met (cancel/outbox unit + code) · AC-3 met (list filters unit + surfaces) · AC-4 met (ics unit) · AC-5 met (home wiring + depcruise) · AC-6 met (status tests) · AC-7 met (UI + i18n + contracts + depcruise)

Live admin session left optional (same bar as feature 31 verify).
