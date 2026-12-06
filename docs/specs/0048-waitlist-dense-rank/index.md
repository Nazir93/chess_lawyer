# 0048. Плотная позиция waitlist (dense rank)

**Date**: 2026-12-02
**Status**: Accepted

## Summary

«Место N» на detail, Home/list и в ответах регистрации становится плотным рангом среди текущих `waitlisted` (FIFO по ticket + `created_at`), а не ticket с дырами после ухода из очереди. Ticket в БД для выдачи мест не меняем.

## Requirements

**User stories**:

- Как член в листе ожидания, после того как кто-то впереди ушёл, я вижу место 1 (или N без дыр), а не старый ticket.
- Как организатор/система, порядок предложения мест остаётся FIFO по существующему sort.

**Acceptance criteria**:

- **AC-1**: Domain helper `denseWaitlistRank(mine, peers)`: peers = текущие `waitlisted` того же event, порядок `(waitlistPosition ASC, createdAt ASC, id ASC)`; ранг = 1-based index of mine; если mine не в peers → `null`.
- **AC-2**: Detail `myRegistration.waitlistPosition`, slim list/home `toListRegistration`, register/waitlist response DTO и my-events registration position для `waitlisted` отдают dense rank (не сырой ticket при наличии peers).
- **AC-3**: После ухода среднего из очереди (cancel/decline/expire leaving holes in tickets) оставшиеся waitlisted видят пересчитанные 1..N без дыр. Unit test с peers tickets `[1,3,5]` → ranks 1,2,3.
- **AC-4**: Назначение нового ticket (`max+1`) и `offerSeats` ORDER BY без изменений. Admin `myRegistration` null. Non-waitlisted → position null.
- **AC-5**: Batch enrichment для list/home: один store-метод peers по `eventIds` (без N+1 на карточку). Typecheck + depcruise; domain tests mandatory (TDD).

## Decision

**Chosen option**: Compute dense rank at read time; keep monotonic ticket in DB for FIFO assignment and unique index.

**Implementation skills**: `tdd` · `nestjs-feature` · `nestjs-data`

## Feature design

### Scope boundaries

| In                                    | Out                                  |
| ------------------------------------- | ------------------------------------ |
| Domain dense rank helper + tests      | Rewriting tickets on leave (compact) |
| Detail + slim list + reg DTO mapping  | Changing offer algorithm             |
| Batch peers load for list/home        | Client CTA copy changes (already OK) |
| my-events waitlisted position display | Admin participant position semantics |

### Value sourcing

| Action       | Value     | Source                                                               |
| ------------ | --------- | -------------------------------------------------------------------- |
| ticket       | int       | `registrations.waitlist_position` (assignment unchanged)             |
| display rank | int\|null | `denseWaitlistRank` over waitlisted peers of the event               |
| peers        | rows      | store `findWaitlistedPeersByEvents(eventIds)` status=waitlisted only |

### Key invariants

- Only caller's registration exposed on member surfaces.
- Rank null when not waitlisted.
- Offer order still `asc(waitlistPosition), asc(createdAt)`.
- Unique partial index on ticket unchanged.

### Critical test scenarios

| Scenario                          | Expected              | AC   |
| --------------------------------- | --------------------- | ---- |
| peers tickets 1,3,5 mine=3        | rank 2                | AC-1 |
| mine not in peers                 | null                  | AC-1 |
| registered with stale ticket      | null via toList       | AC-4 |
| listUpcoming waitlisted after gap | enrichment uses dense | AC-2 |
| nextWaitlistPosition unchanged    | max+1                 | AC-4 |

## Build plan

1. [x] Domain `denseWaitlistRank` TDD → **AC-1, AC-3**
2. [x] Store batch peers + wire service enrichment / detail / toRegDto → **AC-2, AC-5**
3. [x] Update `toListRegistration` (+ tests) to take display position → **AC-2, AC-4**
4. [x] typecheck/depcruise → **AC-5**

## Consequences

**Positive**: Honest «место N» everywhere without write storms or unique-index renumber races.

**Negative / tradeoffs**: Ticket column diverges from display; debug must know both. Extra read of waitlisted peers per event set.

## Follow-up

- [ ] Optional compact-on-leave if ops want ticket == display
- [x] Feature 51 offered CTA on list cards → [0049](../0049-offered-cta-list-card/index.md)

## Rationale

See [rationale.md](./rationale.md).
