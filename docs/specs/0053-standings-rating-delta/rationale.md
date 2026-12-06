# 0053 rationale

## Context

Spec 0051 deferred rating Δ on the standings row. Ref 10 shows a signed change under the name next to the absolute rating. The ledger already stores per tournament calculation runs; S12 and history already read those deltas.

## Options considered

### Option 1: Batch via RatingReadService on the existing port (chosen)

Add `listDeltasForTournament` beside `listCurrentByMemberIds`, keep Nest cycle closed.

**Pros**: Same cycle break as 0051; one standings response.

**Cons**: Port surface grows.

### Option 2: Client fetches ledger separately

**Pros**: Smaller standings DTO.

**Cons**: Extra round trip; easy to leak wrong tournament Δ.

### Option 3: Show leaderboard "last event" Δ instead

**Pros**: Already on MemberRatingSummary.

**Cons**: Wrong semantics for a past evening table; not this tournament.

## Rationale

Option 1 keeps S09 as the single source and reuses the ledger run for that tournament id.

## References

- Specs 0051, 0026, 0027
- Ref 10 tournament standings
