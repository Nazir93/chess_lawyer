# Rationale: 0048 waitlist dense rank

## Context

Spec 0016 promised dense FIFO positions. The store assigns monotonic tickets (`max+1`). Leaving the queue nulls only the leaver's ticket, so Home/list/detail can show «место 3» when the member is first in line. Spec 0046 made that lie visible on cards and enrolled this follow-up as feature 50.

## Options considered

### Option 1: Compact tickets on leave

Renumber remaining waitlisted to 1..N in the same transaction as cancel/decline/expire.

**Pros**: One number in DB; matches AC-1 wording of 0016 literally.

**Cons**: Write amplification, unique-index dance, race under concurrent leaves; touches every leave path.

### Option 2: Dense rank at read (chosen)

Keep tickets for assignment and offer sort. Compute display rank over current waitlisted peers wherever position is shown.

**Pros**: Smallest safe fix; honest UI; no migration; TDD on pure helper; batch peers for lists.

**Cons**: Ticket ≠ display; must wire every mapping site (detail currently bypassed `toListRegistration` for the full DTO field).

### Option 3: Rank only on slim list/CTA

Leave detail on raw ticket.

**Pros**: Tiny diff.

**Cons**: Detail and card disagree; fails feature Done when.

## Rationale

Read-time rank closes the honesty bug on all member surfaces without rewriting the waitlist algorithm or fighting the partial unique index. Offer FIFO stays ticket-ordered among remaining waitlisted rows.
