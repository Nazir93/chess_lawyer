# 0017. Мои мероприятия и отметка явки

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Член видит свои записи (S11: предстоящие / лист ожидания / прошедшие). Организатор мероприятия и админ ведут явку (A07): список, check-in, запись на месте, неявки после complete. Назначение организатора на событие (Q11). QR S17 в этой фиче Assumed как ввод членского номера; подписанный QR (BR07) — follow-up с картой члена.

## Requirements

**User stories**:

- Как член, я смотрю свои предстоящие записи, лист ожидания и прошедшие с статусом явки.
- Как организатор своего события (или админ), я отмечаю явку, записываю на месте и вижу неявки после завершения.
- Как администратор, я назначаю организаторов на мероприятие.

**Acceptance criteria**:

- **AC-1**: `GET /v1/me/events?tab=upcoming|waitlist|past` for active member. Upcoming: registered/offered with `startAt >= now`. Waitlist: waitlisted. Past: attended/no_show/registered/cancelled with `startAt < now` (or completed event). Items: event summary + registration status + `checkedInAt`.
- **AC-2**: `GET /v1/events/:id/participants` requires `checkin.verify` for that eventId (organizer of event or admin). Returns registrations with membership number + displayName only (no phone/telegram — Q11/ПДн). Statuses registered/waitlisted/offered/attended/no_show.
- **AC-3**: `POST /v1/events/:id/checkin` `{ membershipNumber }` or `{ registrationId }` → status `attended`, `checkedInAt=now`. Must be registered (or on-site just created). Policy checkin.verify. Idempotent if already attended.
- **AC-4**: `POST /v1/events/:id/onsite-register` `{ membershipNumber }` → register if seat free (same capacity lock as 13); then checkin. 409 if full (no waitlist on-site Assumed).
- **AC-5**: `POST …/complete` also marks remaining `registered` as `no_show` (BR11 record only). Organizer/admin see no-shows on participants list; member sees own no_show on past tab (Q28).
- **AC-6**: `POST /v1/admin/events/:id/organizers` `{ userId }` assigns `organizer` role scope event (events.manage). List organizers on admin event detail Assumed thin. Audit ROLE_ASSIGN / CHECKIN_*.
- **AC-7**: Web S11 tabs; Admin A07 participants + check-in by number on Events page or dedicated panel; i18n; domain tests for checkin transitions and no_show on complete; S17 camera QR deferred.

## Decision

**Chosen option**: Keep in `events` module; organizer assignment writes `roles` via thin AccessRoles API or events store with audit (Assumed events may insert event-scoped organizer rows to avoid new access write surface — prefer `AccessModule` public `assignEventOrganizer` if exists, else events inserts into roles table Assumed as temporary with comment). Manual membership-number check-in for A07; BR07 QR later.

**Implementation skills**: `tdd` · `nestjs-feature` · `nestjs-data`

## Feature design

### Check-in domain

| From       | To       | Trigger                 |
| ---------- | -------- | ----------------------- |
| registered | attended | checkin                 |
| attended   | attended | idempotent              |
| registered | no_show  | event complete leftover |

### API

| Endpoint                               | Auth                             |
| -------------------------------------- | -------------------------------- |
| `GET /v1/me/events`                    | membership / events.readCalendar |
| `GET /v1/events/:id/participants`      | checkin.verify                   |
| `POST /v1/events/:id/checkin`          | checkin.verify                   |
| `POST /v1/events/:id/onsite-register`  | checkin.verify                   |
| `POST /v1/admin/events/:id/organizers` | events.manage                    |

### Value sourcing

| Value            | Source                            |
| ---------------- | --------------------------------- |
| my tabs          | registrations for membershipId    |
| displayName      | profiles via public API           |
| membershipNumber | memberships.number                |
| organizer grant  | roles (organizer, event, eventId) |

### Critical tests

| Scenario                           | AC   |
| ---------------------------------- | ---- |
| Member lists waitlisted separately | AC-1 |
| Non-organizer 403 on participants  | AC-2 |
| Checkin registered → attended      | AC-3 |
| Complete flips leftover to no_show | AC-5 |

## Build plan

1. [x] Domain checkin/no_show + contracts + organizer assign → **AC-5**, **AC-6**
2. [x] me/events + participants + checkin + onsite → **AC-1**–**AC-4**
3. [x] Web S11 + Admin A07 + tests → **AC-7**

## Consequences

**Positive**: UC02 trail + UC07 manual path; Q11/Q28 closed for MVP visibility.

**Negative / tradeoffs**: No camera QR yet; organizer assign may write roles from events (Assumed) until access owns role writes.

## Follow-up

- [ ] S17 QR with BR07 membership card token
- [ ] Dedicated organizer mobile shell

## Rationale

See [rationale.md](./rationale.md).
