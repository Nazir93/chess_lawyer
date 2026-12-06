# Rationale: 0026 LCC Rating

## Context

TZ §9 and UC04 require an internal Elo-like rating after admin publish. Q04 fixes start 1200, K schedule, and that forfeits are unrated. Schema already has `member_ratings` and `rating_ledger`. Module `rating` is the sole writer.

## Options considered

### Option 1: Sequential Elo within a tournament

Update ratings after each board in round order.

**Cons**: Order-sensitive; TZ says change is computed for the event as a whole. Rejected.

### Option 2: Batch Elo from pre-tournament ratings (chosen)

All boards use ratings frozen at the start of the calculation for that tournament; sum raw deltas; round once.

**Pros**: Matches «по итогам мероприятия»; stable tests.

### Option 3: External rating service

**Cons**: PDn / residency; unnecessary. Rejected.

## Rationale

Option 2 plus ledger runs. Correction reverses the tournament's last run then recomputes forward.

## References

- TZ §9, BR12, UC04
- Q04
- Spec 0001 (`rating` sole ledger writer)
- Spec 0025 publish outbox
