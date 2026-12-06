# 0053. Standings row rating delta on S09

**Date**: 2026-12-06
**Status**: Accepted

## Summary

After feature 53 each standings row already shows the current LCC Rating. This slice adds the change from this tournament's rating run under the name (ref 10), with the same green or red tone as S12. If the evening was unrated or the ledger has no run yet, the Δ chrome stays hidden.

## Requirements

**User stories**:

- As a member on S09, I want to see how much each player's rating moved this evening, so the table matches the product refs.
- As the club, I must not invent Δ when there is no calculation run.

**Acceptance criteria**:

- **AC-1**: `TournamentStandingRowSchema` gains optional nullable `ratingDelta` (`number` int). Null or absent → UI hides Δ.
- **AC-2**: `GET /v1/events/:id/standings` fills `ratingDelta` from the latest ledger run for that tournament (`deltasInRun` semantics), batched once for all standing member ids. No run or missing member row → null.
- **AC-3**: Enrichment goes through `STANDINGS_RATING_PORT` / `RatingReadService` (no `tournaments` → `RatingService` Nest cycle). No N+1.
- **AC-4**: `@lcc/ui` `StandingsRow` accepts optional `ratingDelta` and shows a tone labeled Δ; S09 wires it. Points / WDL / medal / avatar / current rating unchanged.
- **AC-5**: Unit tests for batch + missing run; typecheck; depcruise. No new Nest module.

## Decision

**Chosen option**: Extend the existing standings rating port with a tournament delta batch on `RatingReadService`; enrich in `getStandings`; UI prop on `StandingsRow`.

**Implementation skills**: `nestjs-feature` · `tdd` · `telegram-miniapps`

## Feature design

### Scope boundaries

| In                                        | Out                          |
| ----------------------------------------- | ---------------------------- |
| This tournament's ledger Δ on member rows | Leaderboard period filter    |
| Port + RatingReadService + S09 wire       | Provisional badge on the row |

### API surface

| Endpoint                   | Method | Change                         |
| -------------------------- | ------ | ------------------------------ |
| `/v1/events/:id/standings` | GET    | rows may include `ratingDelta` |

### Value sourcing

| Value       | Source                                                               |
| ----------- | -------------------------------------------------------------------- |
| ratingDelta | `RatingReadService.listDeltasForTournament(tournamentId, memberIds)` |
| rating      | existing 0051 batch                                                  |

### Critical test scenarios

| Scenario              | Expected             | AC  |
| --------------------- | -------------------- | --- |
| published rated + run | deltas set           | 1,2 |
| no calculation run    | all ratingDelta null | 2   |
| member missing in run | that row null        | 2   |
| batch once            | one store call       | 3   |

## Build plan

1. [x] Contracts `ratingDelta` → **AC-1**
2. [x] `RatingReadService.listDeltasForTournament` + port type → **AC-2, AC-3**
3. [x] `getStandings` enrich + tests → **AC-2, AC-3, AC-5**
4. [x] `StandingsRow` + S09 wire → **AC-4**
5. [x] typecheck / depcruise → **AC-5**

## Consequences

**Positive**: S09 matches ref 10; reuses ledger truth.

**Negative / tradeoffs**: Standings payload grows; unrated evenings stay without Δ (correct).

## Follow-up

- [ ] Tick 0051 optional Δ follow up when shipped

## Rationale

See [rationale.md](./rationale.md).
