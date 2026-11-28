# Rationale: 0016 Event waitlist

## Context

Feature 13 returns 409 when full. Q05/BR09/BR10 decide FIFO and 12h offer capped by cutoff, with a 2h broadcast exception.

## Options considered

### Option 1: Always one offer at a time

**Pros**: Simple invariant.

**Cons**: Ignores Q05 near cutoff race.

### Option 2: FIFO single offer + broadcast near cutoff (chosen)

**Pros**: Matches decided Q05; Tracer Bullet covers both paths.

**Cons**: Two modes in one feature.

## Rationale

Option 2 implements the decided default without inventing a new BR code for the 2h window (Assumed constant until settings expands).
