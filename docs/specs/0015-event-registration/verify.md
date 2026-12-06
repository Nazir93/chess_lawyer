# Verify: event registration · spec 0015

## Commands

- [x] `vitest run src/modules/events` → domain registration + calendar suite green → AC-1, AC-2, AC-6
- [x] `tsc --noEmit` (server) → clean → AC-6
- [x] `pnpm depcruise` → green after `home` facade (no membership↔events cycle) → AC-6

## Surfaces

- [x] `POST /v1/events/:id/register` + Idempotency-Key → AC-1, AC-2
- [x] `POST /v1/events/:id/unregister` → AC-3
- [x] Detail `myRegistration` + Web CTA → AC-5, AC-6
- [x] Outbox `registration.created|cancelled` (ack consumer) → AC-4

## Live optional

- [ ] Two parallel registers on capacity=1 → one 200 one 409
- [ ] Same Idempotency-Key twice → identical body

## AC coverage

AC-1…AC-6 met at unit/surface level; live race left optional.
