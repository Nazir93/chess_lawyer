# Rationale: 0025 tournaments and results

## Context

TZ §12 and UC04 require tournament results tied to an event, validation before publish, versioned corrections, and standings with Q29 tiebreaks. Schema already has `tournaments` and versioned `games_results`. Module shell exists. Rating is a separate module (feature 22).

## Options considered

### Option 1: Keep results inside `events` module

**Pros**: Event and tournament already joined in event create.

**Cons**: Violates 0001 map (`tournaments` owns results; events must not grow result writes). Rejected.

### Option 2: First party `tournaments` module + outbox to `rating` (chosen)

**Pros**: Matches architecture map; TDD on pure standings; feature 22 plugs in without rewriting publish.

**Cons**: Two step ship (results then rating).

### Option 3: External tournament SaaS

**Pros**: Pairing tools.

**Cons**: RF data residency, PDn, Q15 defers Swiss Manager. Rejected for MVP.

## Rationale

Chosen option 2. Q15/Q29 decided defaults in open questions. Publish emits outbox; Elo stays in `rating`.

## References

- TZ §§3.2–3.3, 8, 12, 13
- Q15, Q29, Q04
- Spec 0001 module map
- Screen map A08, S09
