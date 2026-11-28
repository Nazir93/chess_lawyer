# 0014. Календарь и карточка мероприятия

**Date**: 2026-11-27
**Status**: Accepted

## Summary

Админ создаёт, публикует, правит и отменяет мероприятия (A06). Члены видят календарь S08 и карточку S09 с площадкой, регламентом и .ics. Запись и аватарки участников остаются заглушками до фич 13/15. Блок «ближайшее» на главной заполняется из опубликованных событий.

## Requirements

**User stories**:

- Как администратор, я создаю мероприятие с площадкой, типом, временем, вместимостью и турнирными полями, публикую и отменяю с причиной.
- Как член, я смотрю предстоящие и прошедшие события с фильтром по типу и открываю карточку с адресом площадки и кнопкой .ics.
- Как член, на главной я вижу ближайшее опубликованное мероприятие.

**Acceptance criteria**:

- **AC-1**: Admin `POST /v1/admin/events` creates `draft` with fields: type (`club_night|tournament|lecture|other`), title (default Assumed `«{venueName}, {localDate}»` if omitted), venueId, description?, startAt, cutoffAt (default startAt − BR08 hours if omitted), capacity null|positive, freePlayAfter, and for `tournament` nested `{ system, timeControl, rounds, ratingPolicy }`. Policies `events.manage` = admin|superadmin.
- **AC-2**: Admin `PATCH /v1/admin/events/:id` while draft/published (not cancelled/completed); `POST …/publish` draft→published; `POST …/cancel` `{ reason }` → cancelled + outbox `event.cancelled` (no PII). List admin with status filter.
- **AC-3**: Member `GET /v1/events?tab=upcoming|past&type=` returns only `published|registration_closed|completed` (not draft); past = startAt < now. Detail `GET /v1/events/:id` includes venue address/map for members, regulation one-liner, capacity/registeredCount, `myRegistration: null` stub, `participantsPreview: []` stub until feature 13. Non-member → 403.
- **AC-4**: `GET /v1/events/:id/calendar.ics` (member) returns `text/calendar` VEVENT. Cancelled events still downloadable with STATUS:CANCELLED Assumed.
- **AC-5**: Home `GET /v1/home` `sections.nextEvent` filled with nearest upcoming published event summary (or null). Membership module calls events public read API (no cycle).
- **AC-6**: Domain transitions: draft→published|cancelled; published→registration_closed|cancelled|completed (completed Assumed admin-only or auto later); cancel requires non-empty reason. Audit `EVENT_CREATE|UPDATE|PUBLISH|CANCEL`.
- **AC-7**: Web S08 list+filters+tabs, S09 detail+ICS link, register CTA disabled/`soon` until 13; Admin A06 form+list; i18n; contracts; tests for transitions + list filters; depcruise: `events` → `access`, `venues`, `settings`, `audit`, `notifications`(outbox only).

## Decision

**Chosen option**: Thin events module with optional 1:1 tournament row; UI filters map rapid/blitz to `type=tournament` (Assumed until dedicated subtype); registration surfaces stubbed.

**Assumed (module ownership)**: `events` inserts/updates the draft `tournaments` 1:1 row at create/patch so there is no Nest cycle with `tournaments` (which will own results/games later and may depend on `events`). Documented exception to «module writes only its tables» until a tournaments public attach API exists without a cycle.

**Implementation skills**: `nestjs-feature` · `nestjs-data` · `tdd` · `nestjs-testing`

## Feature design

### Status machine

| From                            | To                  | Trigger                                       |
| ------------------------------- | ------------------- | --------------------------------------------- |
| draft                           | published           | publish                                       |
| draft                           | cancelled           | cancel+reason                                 |
| published                       | cancelled           | cancel+reason                                 |
| published                       | registration_closed | admin patch/endpoint Assumed via PATCH status |
| published / registration_closed | completed           | admin complete Assumed `POST …/complete`      |

### Regulation line

Assumed format: for tournament `«{system}, {rounds} тур., {timeControl}»`; else time window or «клубный вечер».

### API

| Endpoint                                              | Auth                |
| ----------------------------------------------------- | ------------------- |
| `POST/GET/PATCH /v1/admin/events`                     | events.manage       |
| `POST /v1/admin/events/:id/publish\|cancel\|complete` | events.manage       |
| `GET /v1/events`                                      | events.readCalendar |
| `GET /v1/events/:id`                                  | events.readCalendar |
| `GET /v1/events/:id/calendar.ics`                     | events.readCalendar |

### Value sourcing

| Value           | Source                                            |
| --------------- | ------------------------------------------------- |
| default cutoff  | settings BR08                                     |
| default title   | venue.name + startAt date (Europe/Moscow Assumed) |
| registeredCount | events.registered_count (0 until 13)              |
| nextEvent       | min startAt among published upcoming              |

### Critical tests

| Scenario                             | AC         |
| ------------------------------------ | ---------- |
| Create draft + publish → member list | AC-1, AC-3 |
| Cancel requires reason + outbox      | AC-2, AC-6 |
| Visitor/member 403/200 on GET        | AC-3       |
| ICS contains SUMMARY/DTSTART         | AC-4       |
| Home nextEvent after publish         | AC-5       |

## Build plan

1. [ ] Domain transitions + regulation line + policies + contracts → **AC-6**, **AC-7**
2. [ ] Event/tournament store + service admin CRUD publish/cancel/complete + outbox → **AC-1**, **AC-2**
3. [ ] Member list/detail/ICS + home nextEvent seam → **AC-3**, **AC-4**, **AC-5**
4. [ ] Web S08/S09 + Admin A06 + i18n + tests → **AC-7**

## Consequences

**Positive**: Slice 2 calendar thread live; feature 13 plugs into registeredCount.

**Negative / tradeoffs**: Rapid/blitz filter coarse; no organizer assign UI yet (role rows later); notify on cancel is outbox only.

## Follow-up

- [ ] Feature 13: register + participantsPreview + CTA
- [ ] Organizer assignment UI (Q11)
- [ ] Auto complete by startAt job

## Rationale

See [rationale.md](./rationale.md).
