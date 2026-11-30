# Rationale: 0015 Event registration

## Context

Feature 12 shipped calendar without register. TZ UC02 and BR08 require atomic capacity-safe registration. Q05 waitlist rules belong to feature 14.

## Options considered

### Option 1: Register + waitlist together

**Pros**: Complete S10.

**Cons**: Scope boundary 13 vs 14; higher risk.

### Option 2: Register/cancel only, full → 409 (chosen)

**Pros**: Tracer bullet; unblocks S10 CTA; waitlist isolated.

**Cons**: Temporary 409 instead of queue.

## Rationale

Option 2 matches Tracer Bullet and Q05 deferred to 14.
