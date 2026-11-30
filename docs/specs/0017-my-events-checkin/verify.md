# Verify: my events and checkin · spec 0017

## Commands

- [x] `vitest run src/modules/events/domain src/modules/events/application/events.service.test.ts` → passed (checkin domain, onsite gate, complete no_show, checkin forbidden) → AC-3, AC-5, AC-7
- [x] `tsc --noEmit` server, web, admin → clean
- [x] `pnpm depcruise` → green

## Surfaces

- [x] `GET /v1/me/events` tabs upcoming / waitlist / past → AC-1
- [x] `GET /v1/events/:id/participants` + admin twin → AC-2
- [x] `POST …/checkin` + `onsite-register` → AC-3, AC-4
- [x] `complete` marks leftover `registered` as `no_show` → AC-5
- [x] `POST /v1/admin/events/:id/organizers` via RoleGrantService → AC-6
- [x] Web S11 `MyEventsScreen` + Admin A07 panel on EventsPage → AC-7

## Live optional

- [ ] Member with registrations sees three tabs with correct status
- [ ] Admin checkin by membership number → attended; complete → no_show for leftovers

## AC coverage

AC-1…AC-7 met at unit and surface level. Live race optional.
