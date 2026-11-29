# Rationale: 0037 Event announce from A06

## Context

Spec 0029 seeded `event.announce` as editable but `wired:false` and deferred the A06 button. Cancel/update already enqueue outbox for registrants. Ops still need a one-click club-wide promo matching bot refs 03/37 without typing a manual broadcast.

## Options considered

### Option 1: Reuse A10 manual broadcast only

Admin copies title/body by hand.

**Pros**: No new endpoint.
**Cons**: Does not close 0029 follow-up; no structured placeholders; easy to drift from event data.

### Option 2: Announce endpoint + outbox + template (chosen)

`POST …/announce` with Idempotency-Key; fan-out all active members via `event.announce`.

**Pros**: Matches follow-up; reuses template editor; Tracer Bullet on existing notify stack.
**Cons**: Club-wide noise risk (mitigate later with cooldown).

### Option 3: Announce only to registrants

**Pros**: Smaller audience.
**Cons**: Registrants already got `registration.created`; refs show club-wide promo.

## Rationale

Option 2 closes the deferred button and lights up the existing template. Assumed audience is all active members. VPS not required.
