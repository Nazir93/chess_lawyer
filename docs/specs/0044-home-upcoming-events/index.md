# 0044. Home: несколько upcoming мероприятий

**Date**: 2026-12-01
**Status**: In Progress

## Summary

На главной вместо одной карточки ближайшего события показывается короткая лента (до трёх) ближайших опубликованных встреч. Каждая карточка использует те же поля и CTA, что уже заданы в спеке 0043 (`hostName`, slim `myRegistration`, `status`, `cutoffAt`). Полный календарь остаётся на экране мероприятий.

## Requirements

**User stories**:

- Как член, на главной я вижу до трёх ближайших встреч подряд, а не только одну.
- Как член, на каждой карточке главной CTA «Записаться» / «Открыть» правдив так же, как в списке мероприятий.
- Как член, при отсутствии upcoming я вижу понятное пустое состояние.

**Acceptance criteria**:

- **AC-1**: В `@lcc/contracts` поле `HomeResponse.sections.nextEvent` заменяется на `upcomingEvents: HomeNextEvent[]`. Элемент переиспользует `HomeNextEventSchema` без новых полей. Breaking для клиентов Home.
- **AC-2**: `GET /v1/home` заполняет `upcomingEvents` через `EventsService.listUpcomingSummaries(userId, limit=3)`: статусы как у прежнего next (`published` | `registration_closed`), `startAt > now`, порядок `startAt` ASC, не больше 3. Enrichment 0043: batch `hostName` и slim `myRegistration` только для caller membership; без registration id.
- **AC-3**: Home (S06) рендерит список `EventCard` по `upcomingEvents`; CTA через `showEventRegisterCta`; пустой массив → empty copy. Ссылка на «мои мероприятия» сохраняется.
- **AC-4**: OpenAPI из Zod; unit тесты: empty, cap 3, order, enrichment isolation (`findRegistrationsByEvents(memberId, ids)`); typecheck + depcruise.

## Decision

**Chosen option**: Заменить nullable `nextEvent` на `upcomingEvents[]` с hard cap 3; один store query `findUpcomingPublished(now, limit)` и batch enrichment как на list.

**Implementation skills**: `nestjs-feature`, `nestjs-data`, `tdd`

## Feature design

### Scope boundaries

| In                                          | Out                                 |
| ------------------------------------------- | ----------------------------------- |
| Contracts `upcomingEvents` + OpenAPI        | Home pagination / infinite scroll   |
| `listUpcomingSummaries` + store limit query | Past events on Home                 |
| Home multi EventCard + CTA 0043             | Waitlist position copy (feature 48) |
| Cap 3 fixed in code (not BR)                | S08/S09 visual parity (feature 47)  |

### API

| Endpoint   | Method | Change                                     | Auth   |
| ---------- | ------ | ------------------------------------------ | ------ |
| `/v1/home` | GET    | `sections.upcomingEvents: HomeNextEvent[]` | member |

### Server seams

- `EventStore.findUpcomingPublished(now, limit)` — same filters as former `findNextPublished`, `limit` instead of 1.
- `EventsService.listUpcomingSummaries(userId, limit = 3)` — previews + `hostNameForEvents` + `findRegistrationsByEvents` once for all ids.
- `getNextEventSummary` removed (or thin unused); Home uses only the list seam.
- Constant `HOME_UPCOMING_LIMIT = 3` next to the service method (or module const).

### Value sourcing

| Action      | Value         | Source                                       |
| ----------- | ------------- | -------------------------------------------- |
| rows        | 0…3 events    | `findUpcomingPublished`                      |
| card fields | HomeNextEvent | same mapping as former `getNextEventSummary` |
| CTA         | boolean       | `showEventRegisterCta` (0043)                |
| empty       | copy          | i18n `home.nextEventEmpty` (reuse)           |

### Key invariants

- Only the authenticated member's registration status is attached.
- Cap is hard: never return more than 3 even if more published exist.
- Order stable by `startAt` ascending.
- No new tables / migrations.

### Security model

- Same as 0043: membership scoped registration lookup; no registration UUID on Home DTO.

### Critical test scenarios

| Scenario                 | Expected                                                       | AC   |
| ------------------------ | -------------------------------------------------------------- | ---- |
| No upcoming              | `[]`                                                           | AC-2 |
| 1 published              | length 1, fields mapped                                        | AC-2 |
| 5 published              | length 3, earliest three by startAt                            | AC-2 |
| Member registered on 2nd | that item `myRegistration.status` set; call with membership id | AC-2 |
| No active membership     | all `myRegistration: null`; no reg query                       | AC-2 |
| Home UI empty            | empty copy, no cards                                           | AC-3 |

### Failure and edge cases

- `registration_closed` still appears in the feed (awareness); CTA false via helper.
- Equal `startAt`: DB order is acceptable; no secondary sort required in this slice.

## Build plan

Tracer Bullet: contracts → store/service → home HTTP → HomeScreen → tests/openapi.

1. [x] Contracts: replace `nextEvent` with `upcomingEvents` array → **AC-1**
2. [x] Server: `findUpcomingPublished` + `listUpcomingSummaries` + HomeController → **AC-2**
3. [x] Web HomeScreen list of EventCards + CTA → **AC-3**
4. [x] Tests + OpenAPI + typecheck/depcruise → **AC-4**

## Consequences

**Positive**: Home matches reference feed shape; reuses 0043 enrichment without a second CTA path.

**Negative / tradeoffs**: Breaking Home JSON shape; fixed cap 3 (not configurable via settings).

**Neutral**: S08 remains the full calendar.

## Follow-up

- [ ] Feature 47: S08/S09 visual parity
- [ ] Feature 48: waitlist position on card
- [ ] Optional BR for Home upcoming limit if product wants it tunable

## Rationale

See [rationale.md](./rationale.md).
