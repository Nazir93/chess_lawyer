# Rationale: 0038 S09 post-event

## Context

TZ S09 and findings require organizer, no-shows (Q28), and brief totals after completion. Standings already ship; the rest was never wired on member detail. VPS not needed.

## Options considered

### Option 1: Separate `/no-shows` endpoint

**Pros**: Smaller detail payload.
**Cons**: Extra round trip; S09 always needs it for completed.

### Option 2: Enrich EventDetail (chosen)

**Pros**: One fetch; matches card screen model.
**Cons**: Slightly heavier completed detail.

## Rationale

Option 2 fits Tracer Bullet and existing getMember. Q28 maps cleanly to `checkin.verify`.
