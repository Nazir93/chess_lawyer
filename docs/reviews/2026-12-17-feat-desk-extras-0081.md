# Review, feat desk extras 0081 (commit 6343930 + uncommitted tests), 2026-12-17

**Reviewed by**: Claude Opus 5.5 (author: Grok Build agent, per commit trailer)
**Scope**: 32 files (30 in 6343930 + 2 test files in the working tree), branch vs main (merge base 6343930^)
**Verdict**: Blocked

## Summary

The change adds three small pilot desk features: admins can promote a member from the waitlist into a free seat, venues get an optional metro field, and member dossiers get a private admin note. The metro and note parts are clean and additive (nullable columns, Zod caps, the note is only on the admin detail DTO, audit is wired). The promote path has a real defect. The new dense renumber loop collides with the partial unique index `registrations_event_waitlist_uidx`, because rows in `offered` status keep their waitlist ticket. The renumber also runs in an unspecified order. As a result, promote fails with a 500 in exactly the scenario the user story describes: a seat has freed and the offer timer is running. Promote also ignores pending offers when it decides whether a seat is free, and it does not check the event status.

## Blockers

### 🔴 Waitlist renumber violates the unique index when a seat offer is pending (and can violate it in any case), `apps/server/src/modules/events/infra/event.store.ts:935-956`

**Problem**: After a promote, the loop reassigns `waitlistPosition` for every remaining `waitlisted` peer. The partial unique index `registrations_event_waitlist_uidx` on `(event_id, waitlist_position) WHERE waitlist_position IS NOT NULL` covers all statuses, and `offerSeats` (`event.store.ts:1691-1694`) sets `status = 'offered'` but keeps the ticket. Here is a deterministic case. A seat frees, so W1 (ticket 1) is offered. W2 (ticket 2) and W3 (ticket 3) are still waitlisted. The admin promotes W2. The only remaining peer, W3, gets dense rank 1, so the code runs `UPDATE … SET waitlist_position = 1`, which conflicts with W1's ticket 1. Postgres raises a 23505 error, the transaction rolls back, and the client gets a 500 instead of a stable 409 code. The same thing happens for any choice of waitlisted row while an offer is pending, unless that row is the only waitlisted peer. Even with no offered rows, `peers` is selected without `ORDER BY` and each row is updated on its own. Postgres checks a non-deferrable unique index per row, so if a higher ticket is processed before the lower ticket that currently holds its target value (for example 3→2 before 2→1), the update collides. Heap and index scan order are not guaranteed, so this is nondeterministic.
**Why it matters**: The spec's user story is to "seat people without waiting for the offer timer", which is exactly the state where an `offered` row holds a ticket. Verify passed only because its fixture had no pending offer. In production the «Посадить» button will often return the generic «Не удалось…» error.
**Suggested fix**: Read display positions with `denseWaitlistRank` (spec 0048 already does this, and raw tickets with gaps are allowed). Then either drop the physical renumber and amend AC-1, or renumber safely. To renumber safely: include `offered` tickets when choosing target values (or null the ticket in `offerSeats` when a row moves to `offered`), process peers in ascending ticket order, or use two phases (move to negative or offset values, then to the final values). Add a DB-level test that seeds one offered row and two waitlisted rows and promotes one of them.

## Major

### 🟠 Promote ignores pending seat offers: it takes the offered member's seat and cannot promote the offered member, `apps/server/src/modules/events/domain/registration.ts:74-86`, `apps/server/src/modules/events/infra/event.store.ts:904-922`, `apps/admin/src/features/events/CheckinPanel.tsx:153`

**Problem**: A pending offer does not increment `registeredCount`, so `registeredCount < capacity` stays true while W1 holds an offer. Both the gate and the admin `seatAvailable` flag treat that seat as free. Consider the case where only one other member is waitlisted, so the Blocker's collision does not fire. Promote seats that member, and when W1 then presses "accept", `canAcceptOffer` returns `event_full`, after W1 was already notified that a seat is theirs. The reverse also fails. The offered member is the natural person to seat, but `canPromoteFromWaitlist` requires `waitlisted`, so promoting an `offered` registration returns `registration_not_waitlisted`. The admin UI also lists offered rows in the main table, not the waitlist table. Because a `waitlisted` registration can never have a pending offer (an offer flips the status to `offered`), the "expire pending offers for this reg" loop at `event.store.ts:911-922` is dead code, and the AC-1 clause "pending seat offer for that registration cancelled/expired" is never exercised.
**Why it matters**: This breaks the 0016 FIFO promise that the spec summary says it preserves, and it gives a member a broken accept flow.
**Suggested fix**: Decide this in the spec, through `/architect`, since AC-1 literally says `registeredCount < capacity`. Then either count pending offers as reserved seats in the gate (and return `capacity`, `registeredCount` and pending offers to the desk), or allow promoting an `offered` registration and expire its offer in the same transaction. If other waitlisted members are promoted while an offer is pending, either reject that or expire the offer.

### 🟠 No event status gate on promote, `apps/server/src/modules/events/application/events.service.ts:618-647`, `apps/server/src/modules/events/domain/registration.ts:74`

**Problem**: `promoteFromWaitlist` only loads the event (through `requireEvent`) and checks the registration status and capacity. Cancelling an event (`cancelWithOutbox`) leaves registrations untouched, and completing it only marks no-shows, so waitlisted rows still exist on `cancelled`, `completed` and `draft` events. Promote will move such a row to `registered`, increment `registeredCount`, and emit `registration.created`, which sends the member a «Вы записаны» notification for a cancelled or finished event. The sibling `canOnsiteRegister` gate does restrict to `published | registration_closed`.
**Why it matters**: This is a state transition outside TZ 3.3. It produces a misleading member notification, and a `registered` row on a completed event will look like an unmarked attendee to downstream reads (tournaments and no-show stats).
**Suggested fix**: Add `eventStatus` to `canPromoteFromWaitlist` and allow only `published` and `registration_closed`, with a stable code such as `event_not_open`, as the on-site registration gate does. Add a domain test for it.

### 🟠 Transactional promote and note update have no test above the pure gate, `apps/server/src/modules/events/infra/event.store.ts:875-972`, `apps/server/src/modules/events/application/events.service.ts:618-647`, `apps/server/src/modules/membership/application/membership.service.ts:279-308`

**Problem**: Only `canPromoteFromWaitlist` and the Zod schemas are tested. Several things have no test at all: the store transaction (renumber, offer expiry, counter increment, outbox), the service wiring (audit `REGISTRATION_PROMOTE` with an optional reason, `mapRegError` codes, the `assertCheckin` 403), and `updateAdminNote` (not found, audit `changed` flag). The existing `events.service.test.ts` and `membership.service.test.ts` suites mock the store, so the service tests are cheap to add.
**Why it matters**: The Blocker sits entirely in untested branching store logic. AGENTS.md requires test-first for registration logic.
**Suggested fix**: Add service tests for promote (success with an audit call that includes or omits the reason, `event_full` → 409, `registration_not_waitlisted` → 409, a forbidden organizer) and for `updateAdminNote`. Add a store-level test against Postgres for the renumber with an offered peer, or note the missing DB harness as an explicit, owned gap.

## Minor

### 🟡 The note audit is written outside the update's transaction, `apps/server/src/modules/membership/application/membership.service.ts:279-307`

**Problem**: `findById`, `updateAdminNote` and `audit.write` are three separate statements, so a failed audit insert leaves the note changed with no audit row. `changeStatus` and promote both write audit through `tx`. The `changed` flag is also computed from a read taken before the update (a TOCTOU window).
**Suggested fix**: Do the update and the audit in one transaction, using the `afterWrite(tx)` pattern that `changeStatus` uses.

### 🟡 The note write is authorized by a read permission, `apps/server/src/modules/membership/http/admin-members.controller.ts:96-99`

**Problem**: `PATCH :id/note` is gated by `MatrixPolicy.membersRead`. That matches the spec's wording, and `adminSurface` already limits it to global admins, but authorizing a mutation with a read permission becomes a latent RBAC hole if `membersRead` is ever granted more widely (for example to organizers).
**Suggested fix**: Add a dedicated matrix key (for example `members.note`) or reuse the membership write permission. Record the choice in the spec.

### 🟡 The desk shows a generic error for stale-state promote failures, `apps/admin/src/features/events/CheckinPanel.tsx:199-216`

**Problem**: The handler maps only `event_full`. The likely race, where the row has just been offered or promoted by someone else (`registration_not_waitlisted`), shows the generic «ошибка действия», and the list is not refreshed on failure, so the staff member sees stale data.
**Suggested fix**: Call `refreshParticipants()` on every failure and add an i18n message for the not-waitlisted case.

### 🟡 Migration 0007 has no Drizzle snapshot, `apps/server/drizzle/meta/`

**Problem**: The journal lists 0007, but only `0000`–`0003` snapshots exist. This drift existed before this change (it started at 0004), and the change extends it. The next `db:generate` will diff against stale metadata and may re-emit `ADD COLUMN metro` / `admin_note`.
**Suggested fix**: Regenerate the snapshots in a follow-up, or document that migrations are hand-written and that `db:generate` must not be used.

### 🟡 A test name claims AC-5 coverage it does not provide, `apps/server/src/modules/events/domain/registration.test.ts:120-127`

**Problem**: "does not invent a seat offer path (AC-5…)" only repeats the happy-path gate assertion. Nothing checks that no `seat_offers` row is created.
**Suggested fix**: Rename the test to describe what it checks, or move the AC-5 assertion to a store or service test.

## Nits

- ⚪ `apps/server/src/modules/events/infra/event.store.ts:948-949`: `denseWaitlistRank` re-sorts all peers for every peer (O(n² log n)). Sort once and assign indices.
- ⚪ `apps/server/src/modules/events/infra/event.store.ts:965`: `registration.promoted:${reg.id}` is reused if the same registration is promoted again after a cancel and re-waitlist, so the second notification is deduplicated. This mirrors the existing `registration.created:${id}` pattern; consider suffixing it with the outbox id.
- ⚪ `apps/admin/src/features/content/api.ts:57-75`: the announcement `imageFileId` typing change is unrelated to 0081 and belongs in its own commit.

## Strengths

- The promote store method follows the established register, accept and unregister shape: `FOR UPDATE` on the event, a gate from the pure domain, a counter `+1` in SQL, outbox and audit in the same transaction through `afterWrite(tx)`. The capacity invariant itself cannot be overbooked.
- The note stays private by construction. `adminNote` exists only on `MemberDetailSchema`, its absence from the catalog schemas is asserted, the audit records only `changed` and not the PII text, and there are Zod caps (80 / 2000 / 500) with empty-to-null handling. The `VenueBodySchema.partial()` PATCH does not clear `metro` when it is omitted (checked against Zod 4.6.7).

## Test coverage

Covered: the `canPromoteFromWaitlist` status and capacity branches (including `registered` and `offered` rejections), the contract caps and nullability for metro, the note and the promote reason, the catalog schemas not exposing `adminNote`, and the venue mock updates in `events.service.test.ts`. All pass locally (contracts 4/4, server registration and service suites 42/42). Not covered: the store transaction (renumber, offer expiry, counter, outbox), service promote (audit and reason, error mapping, RBAC), the event status gate (absent), `MembershipService.updateAdminNote`, the `PATCH /admin/members/:id/note` controller (validation and RBAC), and the admin UI behaviour. The Blocker would have been caught by a single DB-level promote test that seeds an `offered` peer.
