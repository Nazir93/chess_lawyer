# 0061. Evening analytics · histogram + scatter (S09)

**Date**: 2026-12-10
**Status**: Accepted

## Summary

On a completed tournament S09, after MetricTiles, members see a rating composition histogram and a strength vs rating scatter built from published standings. Client only from existing standings rows. No new API. Pre event rating snapshots stay Assumed as the rating already on the standing row.

## Requirements

**User stories**:

- As a member on S09 after results, I see how the field was composed by rating band.
- As a member, I see who over/under performed vs rating when they played enough games.

**Acceptance criteria**:

- **AC-1**: Pure helpers build histogram buckets and scatter points from standings (`rating`, `points`, `wins`/`draws`/`losses`); unit tested.
- **AC-2**: Histogram bands Assumed: novices (`rating` null or missing → label as provisional 1200 band), then 1200–1399, 1400–1599, 1600–1799, 1800+. Counts only.
- **AC-3**: Scatter point when `wins+draws+losses >= 3` and `rating` is a number; x = rating, y = score rate `points / (wins+draws+losses)` clamped 0..1. Fewer games → omitted.
- **AC-4**: S09 shows both charts under evening stats when standings exist; i18n RU; accessible labels; no chart npm dependency (inline SVG).
- **AC-5**: No Nest / contracts change required. typecheck / depcruise green. Catalog privacy unchanged (names not required on charts).

## Decision

**Chosen option**: Client compute in `apps/web/src/features/events/` + small presentational SVG in `@lcc/ui` (or feature local). Assumed standing `rating` stands in for pre event rating.

**Implementation skills**: `tdd` · `telegram-miniapps`

**Assumed**: No rating ledger snapshot at event start; current standing rating is enough for Tracer Bullet. Scatter «сила» = tournament score rate, not Elo performance.

## Feature design

### Scope boundaries

| In                         | Out                       |
| -------------------------- | ------------------------- |
| Histogram + scatter on S09 | New `/v1` fields          |
| Client helpers + SVG       | Chart.js / recharts       |
| Bands + min 3 games rule   | Clock move/flag analytics |

### Value sourcing

| Value      | Source                         |
| ---------- | ------------------------------ |
| Ratings    | `TournamentStandingRow.rating` |
| Score rate | points / (wins+draws+losses)   |
| Copy       | `@lcc/i18n`                    |

## Build plan

1. Spec + scope 62 → in-progress.
2. Domain helpers + tests → **AC-1, AC-2, AC-3**.
3. UI components + S09 wire + i18n → **AC-4**.
4. typecheck / depcruise → **AC-5**.

## Consequences

**Positive**: Closes 0040 follow up without API risk.

**Negative**: Rating is not a true pre event snapshot; Assumed until ledger snapshot exists.

## Follow-up

- [x] Pre event rating snapshot on publish → feature **63** / [0062](../0062-pre-event-rating-charts/index.md) (derive from delta)
- [ ] Clock move / flag summary
- [ ] Live pairing on «Сейчас»

## Rationale

See [rationale.md](./rationale.md).
