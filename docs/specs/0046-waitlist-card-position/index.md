# 0046. Позиция в листе ожидания на карточке

**Date**: 2026-12-01
**Status**: Accepted

## Summary

На Home и в списке мероприятий кнопка карточки при статусе `waitlisted` показывает место в очереди (как на детальной карточке), а не только «Открыть». Позиция приходит в slim `myRegistration` без id регистрации.

## Requirements

**User stories**:

- Как член в листе ожидания, на Home и в календаре я вижу своё место в очереди на кнопке карточки.
- Как член не в waitlist, CTA остаётся прежним (Записаться / Открыть).

**Acceptance criteria**:

- **AC-1**: `EventListRegistrationSchema` расширяется полем `waitlistPosition: number | null` (positive int или null). Поле заполняется только когда `status === "waitlisted"`; иначе `null`. Registration id по-прежнему не отдаётся.
- **AC-2**: Server enrichment (`listMember`, `listUpcomingSummaries`) мапит `waitlistPosition` из записи регистрации вызывающего; admin list по-прежнему `myRegistration: null`.
- **AC-3**: Web helper `eventCardCtaLabel` (test-first): при `waitlisted` + позиции → i18n с номером; при `waitlisted` без позиции → fallback copy; иначе прежняя логика (`showEventRegisterCta` → register / openDetail). Home и Events list используют helper.
- **AC-4**: Unit тесты schema mapping + CTA labels; typecheck + depcruise. Без утечки чужих позиций.

## Decision

**Chosen option**: Расширить slim DTO полем `waitlistPosition`; CTA copy на карточке, деталь без изменений.

**Implementation skills**: `nestjs-feature` · `tdd`

## Feature design

### Scope boundaries

| In                               | Out                         |
| -------------------------------- | --------------------------- |
| Contracts slim field             | Offer timer on list card    |
| Server map from existing reg row | Changing waitlist algorithm |
| Home + Events list CTA label     | MyEventsScreen rewrite      |

### Value sourcing

| Action    | Value       | Source                                       |
| --------- | ----------- | -------------------------------------------- |
| position  | int \| null | `registrations.waitlist_position` for caller |
| CTA label | string      | `eventCardCtaLabel` + i18n                   |

### Key invariants

- Only caller's registration; admin null.
- Position null when not waitlisted.
- No registration UUID on list/home.

### Critical test scenarios

| Scenario                 | Expected                       | AC   |
| ------------------------ | ------------------------------ | ---- |
| waitlisted pos 2         | CTA contains "2"               | AC-3 |
| waitlisted pos null      | Fallback waitlist copy         | AC-3 |
| registered               | openDetail (not register)      | AC-3 |
| null myRegistration      | register if CTA open           | AC-3 |
| listMember maps position | `{ status, waitlistPosition }` | AC-2 |

## Build plan

1. [x] Contracts + OpenAPI surface (Zod) → **AC-1**
2. [x] Server slim map helper + list/home enrichment + tests → **AC-2**
3. [x] Web `eventCardCtaLabel` + Home/Events + i18n → **AC-3**
4. [x] typecheck/depcruise → **AC-4**

## Consequences

**Positive**: Honest waitlist UX on the two main surfaces without opening detail.

**Negative / tradeoffs**: Slim DTO grows by one optional field.

## Follow-up

- [x] Optional offered CTA countdown on list → spec [0049](../0049-offered-cta-list-card/index.md)
- [ ] Waitlist position compaction / dense rank on leave (ticket numbers can skip; same issue on detail)

## Rationale

See [rationale.md](./rationale.md).
