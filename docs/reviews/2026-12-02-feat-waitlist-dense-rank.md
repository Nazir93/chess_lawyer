# Review, feat/waitlist-dense-rank, 2026-12-02

**Reviewed by**: Claude Sonnet 5.5 (author on unknown)
**Scope**: 11 files (7 server code/test, 4 docs) + untracked `docs/specs/0048-waitlist-dense-rank/verify.md`, branch vs `fc0523f` (`git diff fc0523f...HEAD`; HEAD is `feat/waitlist-dense-rank`, not `feat/s12-s13-s15-parity`)
**Verdict**: Approve with nits

## Summary

Adds a pure `denseWaitlistRank` domain helper and a batch store query (`findWaitlistedPeersByEvents`). The service uses them to show a dense, gap-free "place N" on detail, list/home, `my-events` and the register/waitlist/offer response DTOs. Tickets and the FIFO offer ordering are untouched, as AC-4 requires. Layering is respected: the domain stays pure, the store does the I/O, and the service wires them. Rank is computed at read time, so there are no write storms and the unique index is unaffected. The issues are minor: the raw ticket is still the fallback in two places, an unneeded peers query runs on hot paths, and the service wiring has thin test coverage.

## Minor

### 🟡 Raw ticket still leaks as a silent fallback, `apps/server/src/modules/events/domain/list-registration.ts:20` and `apps/server/src/modules/events/application/events.service.ts:1213`

**Problem**: `toListRegistration(reg, displayPosition?)` falls back to `reg.waitlistPosition` (the raw ticket) when `displayPosition` is `undefined`. `toDetail` does the same when `waitlistDisplayPosition` is `undefined`. All current callers pass a value, so this is dead today. It also keeps the exact bug from spec 0048 as the default for any future caller that forgets the argument. The unit test "keeps waitlistPosition when waitlisted" (`list-registration.test.ts:15`) enshrines the old behavior. The service logic that decides the displayed position is also duplicated in `toDetail` and `toListRegistration`.
**Why it matters**: A later call site (for example Feature 51's offer CTA on cards) would compile and show gapped tickets again, with no failing test.
**Suggested fix**: Make `displayPosition` a required parameter and drop the ticket fallback in both places. Update the existing tests to pass an explicit value. Compute the display position once and reuse it in `toDetail`, instead of re-deriving it for the slim and full DTOs.

### 🟡 Peers query runs even when no caller registration is waitlisted, `apps/server/src/modules/events/application/events.service.ts:508, 768, 1079`

**Problem**: `listMine`, `listUpcoming` (member) and `listUpcomingSummaries` (Home) always call `findWaitlistedPeersByEvents(eventIds)`. They do this even when the caller has no `waitlisted` registration among those events. That includes the `past` and `upcoming` tabs of `listMine`, admin listings with no member, and every Home load for members who are not on any waitlist. The query also returns every waitlisted row for every event on the page, but only the caller's rank is needed.
**Why it matters**: This is an extra DB round-trip on the hottest endpoint (`/v1/home`), against the NFR budget, for no benefit in the common case. Cost also grows with queue length, where a count would be enough.
**Suggested fix**: Collect the event ids whose caller registration is `waitlisted` and call the store only for those. Skip the call when the set is empty. A follow-up could compute the rank in SQL (a `count(*)` of peers ordered before mine) instead of shipping all rows.

### 🟡 Service wiring is only partly covered, `apps/server/src/modules/events/application/events.service.test.ts:951-995`

**Problem**: `TEST_SIGNAL=configured`. The domain helper and `toListRegistration` are well covered, and one service test covers `listUpcomingSummaries`. The following are not covered:

- `getMember` with a waitlisted registration (the headline detail path, AC-2/AC-3). Existing detail tests all use `waitlistPosition: null`.
- `listMine`.
- `toRegistrationDto`, used by register, waitlist, offer accept/decline and `verifyQrCheckin`. This includes the `status !== waitlisted` short-circuit and a waitlisted case where the registration is missing from the peers.
- `listUpcoming` (member).
- `EventStore.findWaitlistedPeersByEvents`: filtering, ordering, and the empty-ids guard. It is only mocked.
- A peer with `waitlistPosition: null` in `denseWaitlistRank`. It sorts last through the `MAX_SAFE_INTEGER` branch, which is untested.

AC-3 itself is only checked by the domain unit test plus the manual `verify.md` run.
**Why it matters**: A regression in the detail DTO or the register response would not be caught by CI. Both are user-visible and were the point of the spec.
**Suggested fix**: Add a service test for `getMember` (waitlisted, with a gap, expecting the dense rank), one for `listMine`, and one for the register/waitlist DTO. Add a store-level integration test if the repo has a DB test harness. Add a domain case for a null ticket.

## Nits

- ⚪ `apps/server/src/modules/events/domain/dense-waitlist-rank.ts:30`, the store already returns peers in `(ticket, createdAt, id)` order, and the domain sorts again on every call. In list loops that is O(items × n log n) per request. Consider documenting that peers may be unsorted, or sorting once per event.
- ⚪ `apps/server/src/modules/events/infra/event.store.ts:495`, the inline peer row type is repeated three times in the signature. Reuse `WaitlistPeer`, or export a type from the store.
- ⚪ `apps/server/src/modules/events/application/events.service.ts:561`, `listParticipants` (admin) still returns the raw ticket as `waitlistPosition`. Out of scope per the spec, but the field name now means two different things across surfaces. Worth a note in the spec or `GLOSSARY.md` (ticket vs display rank).
- ⚪ `apps/server/src/modules/events/infra/event.store.ts:1535`, the offer ordering `asc(waitlistPosition), asc(createdAt)` has no `asc(id)` tiebreak, while the display rank adds it. Ties are practically impossible given the unique partial index, but the rank and the offer order are not guaranteed identical in a degenerate case.
- ⚪ `apps/server/AGENTS.md` (Events), the specs list lacks `0048` and the slim `myRegistration` line does not mention dense rank. Fine to leave to `/sync`. The spec status is still "In Progress".

## Strengths

- Clean separation: pure domain function with TDD-style tests (gaps `[1,3,5]`, not-in-peers, tie-breaks, no input mutation), one batch store method, thin service wiring. The depcruise-relevant layering is preserved.
- Tickets, `nextWaitlistPosition` (`max+1`) and the FIFO offer ordering are untouched. Read-time rank avoids renumbering races against the partial unique index, as the spec intends.
- Only the caller's rank is exposed. No peer identity or other members' tickets reach member surfaces. Non-waitlisted statuses return `null`, which matches the Zod contract (`positive().nullable()`).
- List, my-events and Home are batched by `eventIds` (no per-card N+1), as AC-5 requires. The one single-event query in `toRegistrationDto` is gated on `status === "waitlisted"`.

## Test coverage

Covered: the domain helper (gaps, tie-breaks, not-in-peers, immutability), `toListRegistration` with explicit display and `null`, and one service enrichment test for the Home summaries with a stale ticket. Not covered: the detail path, `listMine`, the register/offer DTO mapping, the SQL peers query, and the null-ticket branch in the domain (see the Minor finding). `verify.md` records a manual check of the detail and Home endpoints, and the typecheck and depcruise runs. I did not re-run them.

## Follow-up (author)

Applied before merge:

- Removed raw ticket fallback in `toListRegistration` and `toDetail` (omitted / missing display → `null`, never ticket). Tests rewritten.
- Gated `findWaitlistedPeersByEvents` on waitlisted caller rows in `listMine`, `listUpcoming` (member), and Home summaries.
- Re-ran domain + service vitest (38), typecheck, depcruise: green.

Left for a later slice (Minor 3 / nits): extra service tests for `getMember` / `listMine` / register DTO; SQL rank; admin ticket vs display glossary note.
