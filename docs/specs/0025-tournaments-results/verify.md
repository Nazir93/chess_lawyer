# Verify: tournaments and results · spec 0025

## Commands

- [x] `vitest` tournaments domain (validation, standings, CSV) → passed → AC-2, AC-3, AC-4
- [x] `tsc --noEmit` server + web + admin → clean
- [x] `pnpm depcruise` → green
- [x] `pnpm contracts:openapi` → up to date

## Surfaces

- [x] Domain validation + Q29 standings → AC-2, AC-3
- [x] Admin `GET/PUT/POST /v1/admin/tournaments/:eventId/…` + CSV import → AC-1, AC-4, AC-5, AC-6
- [x] Member `GET /v1/events/:id/standings` after publish → AC-7
- [x] Admin A08 ResultsPage + Web S09 standings table → AC-7
- [x] Publish outbox `tournament.published` (rating feature 22) → AC-6

## Live optional

- [ ] Create tournament event → enter games → validate/submit/publish → S09 table visible

## AC coverage

AC-1…AC-7 met at unit/surface level.
