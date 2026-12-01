# Review, feat/waitlist-card-position, 2026-12-01

**Reviewed by**: Claude Sonnet 5.5 (author on a different model)
**Scope**: 14 files (plus uncommitted `docs/specs/0046-waitlist-card-position/verify.md` and `docs/scope/stage2.md`), branch vs `feat/events-s08-s09-parity` (bbdf76a)
**Verdict**: Changes requested

## Summary

Spec 0046 adds `waitlistPosition` to the slim `EventListRegistration` DTO. The server maps it through a small pure domain helper (`toListRegistration`), and a web helper `eventCardCtaLabel` drives the Home and Events card CTAs. The layering is clean, the registration id stays off the slim DTO, admin lists stay `null`, and the helper and mapping have focused tests. The headline issue is that the waitlist branch in the CTA helper runs before any event status or cutoff gate. A waitlisted member therefore sees "Лист · место N" on cancelled events. A second concern is that `waitlist_position` is a non-compacted ticket number, not a rank, so "место N" can be wrong.

## Major

### 🟠 Waitlist CTA ignores event status, `apps/web/src/features/events/event-card-cta-label.ts:17`

**Problem**: The `waitlisted` branch returns before the event `status` or cutoff is considered. `cancelWithOutbox` (`event.store.ts:248-270`) does not touch registrations, so a member's registration stays `waitlisted` on a cancelled event. The upcoming list also includes cancelled events, which `showUpcomingStatusBadge` marks with a badge. That card now shows the badge "Отменено" together with the CTA "Лист · место 2". The same applies to the "next upcoming" card on a completed event's detail and to any non-published status. Before this change the CTA was the neutral "Открыть".
**Why it matters**: The slice's stated goal is an honest CTA, and the card now contradicts itself. A user would believe they still hold a queue place on a dead event.
**Suggested fix**: Show the waitlist copy only when the event is still live (for example `published` or `registration_closed`, and before the event start). Otherwise fall through to `openDetail`. Add a test for `status: "cancelled"` + waitlisted.

## Minor

### 🟡 Position is a ticket number, not a rank, `apps/server/src/modules/events/domain/list-registration.ts:13`

**Problem**: `waitlist_position` is assigned as `max(waitlistPosition among waitlisted) + 1` (`event.store.ts:609-617`). It is never compacted. When someone ahead unregisters or declines, their row gets `waitlistPosition: null` (`:747`, `:928`) and everyone behind keeps their old number. Spec 0016 AC-1 says "dense FIFO", but the code does not deliver that. The detail screen already has this problem. The new CTA makes it far more visible, and the Home and list cards are the main surfaces.
**Why it matters**: "Лист · место 3" may be shown to the member who is actually first in line.
**Suggested fix**: Out of scope for 0046 (the spec excludes changing the waitlist algorithm), so log a follow-up. Either compute rank at read time (a count of waitlisted rows with a lower position or earlier `created_at`) or compact on leave. Add the follow-up to the spec's Follow-up list, and consider noting the caveat in `rationale.md`.

### 🟡 Fragile string comparison to swap the CTA label, `apps/web/src/features/events/EventsScreen.tsx:428-438`

**Problem**: The next-upcoming card compares the helper's output with `t("actions.register")` to substitute `events.nextUpcomingCta`. This couples control flow to the display string, so any copy change or collision silently breaks it. It also adds an IIFE inside JSX.
**Why it matters**: Maintainability. The check is correct today but breaks without any signal.
**Suggested fix**: Have the helper return a discriminated kind (`register` | `waitlist` | `open`) plus a label, or accept an optional `registerLabel` override. Alternatively, use `showEventRegisterCta` for the register branch here.

### 🟡 CTA label tests are weak and miss edge cases, `apps/web/src/features/events/event-card-cta-label.test.ts:6-16`

**Problem**: The waitlisted-with-position test uses `.toContain("2")`, which would also pass for a label with a position of 12 or 20, or with any stray "2". The tests match Russian literals by regex (`/Записаться/`, `/Открыть/`) instead of the i18n keys, so they break on any copy edit. There is no case for a non-published event (see the Major finding), for `waitlistPosition: 0` or a negative value (the helper falls back to "unknown"), or for `offered`.
**Why it matters**: The unguarded branch is the one with the live bug.
**Suggested fix**: Compare against `t(...)` output (exact string for pos 2). Add cancelled/closed/past-cutoff waitlisted cases and the `pos <= 0` fallback.

### 🟡 Domain helper test misses non-waitlisted statuses with `null`, `apps/server/src/modules/events/domain/list-registration.test.ts`

**Problem**: Only `registered` with position 1 is covered for nulling. `offered`, `cancelled` and the other statuses are not covered. This is low risk because the logic is a single equality, but the spec's invariant is "null when not waitlisted".
**Suggested fix**: Add a `it.each` over all `RegistrationStatus` values except `waitlisted`.

## Nits

- ⚪ `apps/server/src/modules/events/domain/list-registration.ts:4`, the input and output types are duplicated inline. Derive the return type from `EventListRegistration` (non-null) in contracts so the shape cannot drift. `events.service.ts:1131` repeats the inline shape a third time.
- ⚪ `apps/server/AGENTS.md` (Events section) still says slim `myRegistration.status`, and `apps/web/AGENTS.md` still says "CTA via `showEventRegisterCta`". Both are now stale (`/sync`). Spec 0046 is also not in the lists of specs.
- ⚪ `apps/web/src/features/events/event-card-cta-label.ts:6`, `status: EventStatus | string` collapses to `string`. This is inherited from `showEventRegisterCta`, but pick one.
- ⚪ `docs/specs/0046-waitlist-card-position/index.md:8`, `Status: In Progress` while all build, verify and test boxes are ticked. Update at `/document` or `/sync`.
- ⚪ AC-1 wording says `waitlistPosition: number | null`, while the contract makes the key required-nullable. That matches the tests, but old cached `/v1/home` payloads in a service worker or older clients would lack the key. The helper tolerates `undefined`, so this is fine. The web contract parse, if any, would reject it. Worth confirming that no client-side `EventListRegistrationSchema.parse` runs on cached responses (none was found in this diff).

## Strengths

- A pure domain helper (`toListRegistration`) is applied at all four list/home/my-events mapping sites, so the "null unless waitlisted" invariant lives in one place, with no logic in the controller or React.
- The security invariants hold: the registration id is not in the slim DTO, admin list `myRegistration` stays `null`, and positions come only from the caller's own registration row. There are no new queries, so there is no extra N+1 risk.
- Home and Events share one helper instead of copying CTA logic, and the strings sit in `packages/i18n` with an explicit "unknown position" fallback.
- Server service tests were updated for the new shape (`waitlistPosition: 2` for waitlisted, `null` for registered), and a domain-level test file was added.

## Test coverage

Configured (vitest). Covered: `toListRegistration` for waitlisted with a number, waitlisted without a number, and non-waitlisted with a stale number. The service enrichment tests for `listMember`, `listUpcomingSummaries` and the batch path assert the new shape. The CTA helper has four cases (position, fallback, register, open). Gaps: waitlisted on a non-live event (the Major finding), the other non-waitlisted statuses on the server, `pos <= 0`, and exact-copy assertions. There is no test of the `EventsScreen` next-upcoming label swap. `verify.md` records manual and API verification against demo data. I did not run the test suite.
