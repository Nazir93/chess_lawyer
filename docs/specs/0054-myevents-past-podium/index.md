# 0054. MyEvents past EventCardPast and top-3

**Date**: 2026-12-06
**Status**: Accepted

## Summary

The S08 past calendar already shows EventCardPast with a top three podium. This slice brings the same look to «Мои · прошедшие»: enrich `listMine` past with `resultsTop` on the nested event, and render EventCardPast with a secondary open CTA.

## Requirements

**User stories**:

- As a member on MyEvents past, I want the same podium cards as the calendar past tab, so finished evenings look consistent.
- As a hidden catalog member, I must not leak my name on someone else's MyEvents podium.

**Acceptance criteria**:

- **AC-1**: `GET /v1/me/events?tab=past` fills `event.resultsTop` with the same batch rules as S08 past (completed + published/corrected tournament; else `[]`). Upcoming/waitlist stay `[]`.
- **AC-2**: Batch via existing `getPublishedTop3ByEventIds` / `resultsTopForPastRows` (no N+1). Catalog mask unchanged.
- **AC-3**: MyEvents past tab renders `EventCardPast` + podium when `resultsTop` non empty; secondary CTA opens event detail. No register CTA.
- **AC-4**: Unit test for listMine past enrichment; typecheck; depcruise. No new Nest module. Contracts unchanged if `EventListItem.resultsTop` already exists.

## Decision

**Chosen option**: Reuse S08 enrichment on `listMine` past + EventCardPast UI.

**Implementation skills**: `nestjs-feature` · `telegram-miniapps` · `tdd`

## Feature design

### Scope boundaries

| In                                       | Out                  |
| ---------------------------------------- | -------------------- |
| listMine past resultsTop + EventCardPast | Home recentResults   |
| Open detail from MyEvents past card      | Waitlist/upcoming UI |

### Critical test scenarios

| Scenario                      | Expected        | AC  |
| ----------------------------- | --------------- | --- |
| past completed published      | resultsTop 1..3 | 1,2 |
| past cancelled / no standings | []              | 1   |
| upcoming mine                 | []              | 1   |

## Build plan

1. [x] `listMine` past enrich resultsTop → **AC-1, AC-2**
2. [x] MyEventsScreen EventCardPast + open detail → **AC-3**
3. [x] Tests + typecheck + depcruise → **AC-4**

## Consequences

**Positive**: MyEvents past matches S08.

**Negative / tradeoffs**: Extra batch on MyEvents past load (same as calendar).

## Follow-up

- [ ] Tick 0050 MyEvents follow up when shipped

## Rationale

See [rationale.md](./rationale.md).
