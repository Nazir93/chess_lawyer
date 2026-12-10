# Rationale: 0062 pre event rating for charts

0061 charts used current standings `rating` as an Assumed pre event stand in. After later rated events that value drifts.

Options:

1. Client: `rating − ratingDelta` (false once current LCC moved after this tournament).
2. Expose ledger `oldRating` on the standings row as `preEventRating`.
3. New snapshot table filled at event publish / check in.

Chose 2: ledger already stores oldRating per calculation run; enrichment already batches that run for deltas; one extra field, correct for every historical evening.
