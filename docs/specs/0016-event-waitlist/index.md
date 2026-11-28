# 0016. Лист ожидания

**Date**: 2026-11-27
**Status**: Accepted

## Summary

При заполненной вместимости член встаёт в FIFO очередь (BR09/Q05). Освободившееся место предлагается одному (или всем, если до cutoff меньше 2 часов). Срок предложения из BR10, не позже cutoff. Истечение крутит очередь фоновой задачей. S10 показывает позицию и таймер.

## Requirements

**User stories**:

- Как член, при полном мероприятии я встаю в лист и вижу номер в очереди.
- Как первый в очереди, я получаю предложение места с таймером и подтверждаю или отказываюсь.
- Как система, при истечении предложения я передаю место следующему ровно одному (или открываю гонку ближе к cutoff).

**Acceptance criteria**:

- **AC-1**: `POST …/register` when full → `waitlisted` with `waitlistPosition` (dense FIFO by `created_at`); response status `waitlisted`; unlimited capacity never waitlists. Idempotency key still applies.
- **AC-2**: Unregister of `registered` (before cutoff) decrements count; if waitlist nonempty, create exactly one pending `seat_offers` for next FIFO waitlisted (status → `offered`), `expiresAt = min(now+BR10.offerHours, cutoffAt)`. Outbox `seat_offer.created`.
- **AC-3**: Assumed broadcast window from Q05: if `cutoffAt - now < 2h` and a seat frees, set all `waitlisted` to `offered` with the same expiresAt; first `POST …/offers/:id/accept` wins under event lock; others get `offer_expired`.
- **AC-4**: `POST /v1/events/:eventId/offers/:offerId/accept` and `…/decline` (member owns registration). Accept → `registered`, increment count, cancel sibling pending offers for that event. Decline → registration `cancelled` (or back to waitlist Assumed: `cancelled` leave queue), expire offer, advance next (single mode).
- **AC-5**: Worker/local poller expires `seat_offers` where `expires_at < now` and `status=pending` → offer `expired`, registration `offer_expired`, then offer next (single mode). Uses settings BR10.
- **AC-6**: Detail DTO: `myRegistration` includes `waitlistPosition`, `offerExpiresAt` when offered. Web S10: waitlist copy + timer + confirm/decline. Domain tests for FIFO order, single offer invariant, expire advance. Audit `SEAT_OFFER_*`.

## Decision

**Chosen option**: Keep waitlist inside `events` module (registrations + seat_offers tables). Single offer is default; broadcast path when within 2h of cutoff (Assumed constant `BROADCAST_WITHIN_HOURS=2` from Q05, not a BR code until settings grows).

**Implementation skills**: `tdd` · `nestjs-feature` · `nestjs-data` · `nestjs-testing`

## Feature design

### Transitions (registration)

| From                 | To            | Trigger                |
| -------------------- | ------------- | ---------------------- |
| (new)                | waitlisted    | register when full     |
| waitlisted           | offered       | seat freed / broadcast |
| offered              | registered    | accept                 |
| offered              | offer_expired | expire or lost race    |
| waitlisted / offered | cancelled     | decline or unregister  |

### API

| Endpoint                                           | Auth            |
| -------------------------------------------------- | --------------- |
| existing register/unregister                       | events.register |
| `POST /v1/events/:eventId/offers/:offerId/accept`  | events.register |
| `POST /v1/events/:eventId/offers/:offerId/decline` | events.register |

### Value sourcing

| Value            | Source                                         |
| ---------------- | ---------------------------------------------- |
| queue order      | BR09 fifo = min waitlist_position / created_at |
| offer TTL        | BR10.offerHours capped by cutoffAt             |
| broadcast window | Assumed 2 hours (Q05)                          |

### Critical tests

| Scenario                                            | AC   |
| --------------------------------------------------- | ---- |
| Full → waitlisted position 1 then 2                 | AC-1 |
| Cancel registered → only position 1 offered         | AC-2 |
| Expire → next offered                               | AC-5 |
| Broadcast: two accepts → one registered one expired | AC-3 |

## Build plan

1. [ ] Domain waitlist/offer rules + BR10 helper → **AC-1**, **AC-2**, **AC-3**
2. [ ] Store register waitlist path + offer create/accept/decline/expire job → **AC-2**, **AC-4**, **AC-5**
3. [ ] Contracts + Web S10 timer UI + tests → **AC-6**

## Consequences

**Positive**: UC03; register no longer hard 409 when full.

**Negative / tradeoffs**: Bot copy for seat offers thin ack until feature 16; decline leaves queue (not re-queue) Assumed.

## Follow-up

- [ ] Feature 16 notify on seat_offer.created
- [ ] Organizer cancel after cutoff (Q05)

## Rationale

See [rationale.md](./rationale.md).
