# 0062. Pre event rating for evening charts (S09)

**Date**: 2026-12-10
**Status**: Accepted

## Summary

Evening histogram and scatter on S09 use the member's rating **before** this tournament's rating calculation. Standings expose ledger `oldRating` as `preEventRating`. Charts prefer that field and fall back to current `rating` when the ledger has no row. Closes the Assumed stand-in from [0061](../0061-evening-analytics-charts/index.md).

## Requirements

**User stories**:

- As a member on S09, I see field composition by the ratings people brought into the evening, not later LCC values.
- As a member, scatter x axis matches the same pre event rating.

**Acceptance criteria**:

- **AC-1**: Helper `preEventRating(row)` returns ledger `preEventRating` when finite; otherwise `rating` (null stays null). Unit tested.
- **AC-2**: `buildRatingHistogram` and `buildStrengthScatter` use that helper for banding and scatter x.
- **AC-3**: Standings enrichment loads ledger `oldRating` + `delta` for rated tournaments with a calculation run; contracts add optional `preEventRating`. typecheck and depcruise green.
- **AC-4**: Unrated events and members without a ledger row keep Assumed current `rating` behavior from 0061.

## Decision

**Chosen option**: Expose ledger `oldRating` on standings as `preEventRating` (same batch as delta). Client charts prefer it.

**Rejected**: Client `rating − ratingDelta` (wrong once later rated events move current LCC). New snapshot table at publish (heavier; ledger already stores oldRating at calc).

**Assumed**: Latest calculation run for the tournament is the source of truth for pre event rating of players who entered that run. Members without a ledger row fall back to current rating.

**Implementation skills**: `tdd` · `nestjs-feature`

## Feature design

### Scope boundaries

| In                                            | Out                            |
| --------------------------------------------- | ------------------------------ |
| `preEventRating` on standings + chart helpers | Snapshot at event publish time |
| Rating port `listLedgerForTournament`         | Chart.js                       |

### Value sourcing

| Value            | Source                                             |
| ---------------- | -------------------------------------------------- |
| Pre event rating | `rating_ledger.oldRating` via standings enrichment |
| Fallback         | `standing.rating` (0061 Assumed)                   |

## Build plan

1. Spec + scope 63 → in-progress.
2. Port + enrichment + contracts + tests → **AC-3**.
3. Client helper + chart tests → **AC-1, AC-2, AC-4**.
4. Tick 0061 follow up.

## Consequences

**Positive**: Charts stay correct for older evenings after later rated events.

**Negative**: Fallback still drifts for players who never entered a ledger row for this tournament.

## Follow-up

- [ ] Persist true start of event snapshot at check in / first round (if product needs pre calc accuracy for unrated players)
- [ ] Clock move / flag summary
- [ ] Live pairing on «Сейчас»

## Rationale

See [rationale.md](./rationale.md).
