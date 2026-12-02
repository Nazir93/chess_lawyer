# Review, feat/offered-cta-list-card, 2026-12-02

**Reviewed by**: Claude Sonnet 5.5 (fresh)
**Scope**: 15 files, +405/-23 (6 server code/test, 2 web code/test, contracts + i18n, 5 docs), branch `feat/offered-cta-list-card` (2 commits: `ff0b6e2` spec, `0e6bb9b` feature) vs `feat/waitlist-dense-rank` (`git diff feat/waitlist-dense-rank...HEAD`). Untracked `docs/specs/0049-offered-cta-list-card/verify.md` was also read. Governing spec: `docs/specs/0049-offered-cta-list-card/index.md`. I did not re-run typecheck, depcruise or vitest; the results below come from `verify.md` and from reading the code.
**Verdict**: Request changes

## Summary

Adds `offerExpiresAt` to the slim `EventListRegistration`. A new store method, `findPendingOffersByRegistrationIds`, loads pending offers in one query for the caller's `offered` registrations. `toListRegistration` carries the expiry, and `eventCardCtaLabel` gets an `offered` branch with two new i18n strings. The server side is clean. It is batched, gated on a non-empty offered set, keyed by the caller's own registration ids, and layered correctly. The ticket (`waitlistPosition`) stays `null` for `offered`, and the full detail DTO is not touched. Card click still navigates to detail on all three call sites.

The one blocking issue is user-visible. The label renders remaining time with `formatDuration` (`MM:SS`), but BR10 offers last **12 hours**. A fresh offer would read «Принять · 719:59». The tests only use a 15 minute offer, so this passes CI. The fix is small and local to the web label.

## Critical / Major

### 🔴 Remaining time in the CTA is MM:SS, but real offers last hours, `apps/web/src/features/events/event-card-cta-label.ts:30-38` (`packages/i18n/src/index.ts:947`)

**Problem**: `formatDuration(ms)` returns `MM:SS` with unbounded minutes. BR10 is `offerHours` (`tz.md:105`, default 12 hours, capped at the registration deadline; `domain/waitlist.ts:4`). So the card label is «Принять · 719:59» right after an offer, and «Принять · 90:00» with 90 minutes left. The spec example and every test use `15:00`, a case that real data rarely produces. The label also looks like a live countdown (seconds shown), but it is a render time snapshot. Home and Events do not tick, so the seconds are frozen and wrong within a second.
**Why it matters**: AC-3 and the review focus ask for an _honest_ CTA. A frozen `719:59` reads as a bug or a clock time and does not tell the member how much time they have left. The urgency cue is the whole point of this slice.
**Suggested fix**: Use a coarse, human format in the label only (for example `11 ч 59 мин` / `45 мин` / `< 1 мин`, rounded to minutes), via a new i18n helper or keys. Do not show seconds on a non-live surface. Add tests with a multi-hour offer and a sub-minute offer. Leave `formatDuration` as is for the live detail timer. If you keep `MM:SS`, a live tick (the follow-up in spec 0049) becomes a requirement, not an option, and hours still need handling.

## Minor

### 🟡 Lapsed-but-still-`pending` offer keeps saying "accept", `apps/web/src/features/events/event-card-cta-label.ts:39` and `apps/server/src/modules/events/infra/event.store.ts:588-608`

**Problem**: `findPendingOffersByRegistrationIds` filters on `status = 'pending'` only. The `SeatOfferExpiryService` poller flips offers to expired with some lag. In that window the server returns a past `offerExpiresAt`, and the client falls back to `events.offeredCta` («Принять место»). That matches the AC-3 text ("fallback without timer when missing or expired"). But the card now invites an action that the server will reject, and there is no hint that the offer lapsed.
**Why it matters**: Low frequency, but it is the same honesty concern. It also affects the case where `offerExpiresAt` is `null` because the pending row is gone while the status is still `offered` (a race with accept/decline or expiry).
**Suggested fix**: Either have the client use neutral copy («Открыть») when expiry is missing or past, or have the service drop expiries `<= now` and let the label degrade. Whichever you pick, record it in the spec, since AC-3 currently mandates the "accept" fallback.

### 🟡 Service wiring only covered on one of three list paths, `apps/server/src/modules/events/application/events.service.test.ts:995-1040`

**Problem**: Exactly one new service test exists, for `listUpcomingSummaries` (Home) with `offered` plus a pending offer. The same enrichment is added to `listMine` (`events.service.ts:515`) and `listMember` (`:786`) with no test. The following spec scenarios from "Critical test scenarios" have no service level test:

- `offered` with no pending row, so `offerExpiresAt` is `null` (domain level only).
- `listMine` and `listMember` (Events tab, the surface AC-3 names).
- "No offered registrations, no `seat_offers` query" is asserted only incidentally on a `waitlisted` page.
- `EventStore.findPendingOffersByRegistrationIds` itself is only mocked (the empty-ids guard, the `pending` filter and the `registrationId` keying are unexercised).

AC-4 (card click opens detail) has no test. I confirmed by reading that the `onCta` handlers in `HomeScreen.tsx:253`, `EventsScreen.tsx:434` and `:549` still navigate to detail, and that the diff leaves them alone.
**Why it matters**: A regression in the Events tab mapping or in the store filter would pass CI. A wrong `pending` filter would also make expired or accepted offers show up on cards.
**Suggested fix**: Add service tests for `listMember` and `listMine` (offered with pending, offered without pending, no offered means no store call). Add a store test if the repo has a DB harness. A small render test for the Home or Events card CTA text and `onCta` would cover AC-4.

### 🟡 Required response field added without a rollout note, `packages/contracts/src/index.ts:532`

**Problem**: `offerExpiresAt` is a required `nullable()` field on a schema shared by Home and the member list. If the web bundle parses responses with these schemas, a client deployed ahead of the server (or a cached PWA shell against an old API) fails parsing on every list and Home load, not only for offered members. Spec 0049 does not mention deploy order.
**Why it matters**: Home is the landing screen. Breakage would be total, not limited to the new feature.
**Suggested fix**: Confirm whether the client validates responses with Zod. If it does, either deploy server first (and say so in the spec or PR), or make the field `.nullable().optional()` on the client-facing read path for one release. The label helper already accepts `offerExpiresAt?: string | null`, so the client side is ready for it. `packages/contracts/openapi.json` is a stub (no `myRegistration` entries), so no regen was needed. That matches the build plan only loosely, since step 5 claims "OpenAPI regen".

## Nits

- ⚪ `apps/server/src/modules/events/application/events.service.ts:515, 786, 1104`, `offerExpiresByRegistrations` runs sequentially after previews, hosts and peers. The queries are independent, so a `Promise.all` would cut latency when a page has offered rows. It is a cheap gate today, so this is only a nit.
- ⚪ `apps/server/src/modules/events/application/events.service.ts:515-517`, `listMine` queries offers for the `past` tab and for cancelled or completed events. The label forces «Открыть» there anyway, so the query could be skipped. It is one batched query and bounded by page size.
- ⚪ `apps/server/src/modules/events/application/events.service.ts:1264-1267`, `toDetail` calls `toListRegistration(myRegistration, display)` without an expiry. That is harmless because the full `myRegistration` (with `offerId` / `offerExpiresAt`) overrides it a few lines later, but the slim part of the detail DTO is built with `offerExpiresAt: null` and then discarded. A short comment would prevent a future "fix" that adds the expiry here and creates two sources of truth.
- ⚪ `apps/server/src/modules/events/domain/list-registration.ts:14`, `offerExpiresAt` is again an optional parameter defaulting to `null`. The 0048 review asked for required parameters to stop silent defaults. Here a forgotten argument silently produces a card with no timer. The `displayPosition` and `offerExpiresAt` pair could be one `{ displayPosition, offerExpiresAt }` object.
- ⚪ `apps/web/src/features/events/event-card-cta-label.ts:9-13`, `offerExpiresAt` and `waitlistPosition` are optional here but required in the contract. That is fine as a tolerant helper, but the tests always pass both. Add one call with the field omitted.
- ⚪ `apps/server/AGENTS.md` (Events), `apps/web/AGENTS.md` (Home and Events lines) and the specs list still describe slim `myRegistration` as `status` + `waitlistPosition` and list `0046` only. Leave this to `/sync`. Spec 0049 status is still "In Progress" and `verify.md` is untracked.
- ⚪ `docs/specs/0049-offered-cta-list-card/index.md`, the example timer in "Value sourcing" and the label tests use short offers. Please add a note about the 12 hour BR10 default.

## Strengths

- **No N+1**: `findPendingOffersByRegistrationIds` is a single `inArray` query. All three list paths (`listMine`, `listMember`, `listUpcomingSummaries`) go through one helper. The helper returns early with no query when no row is `offered` (AC-2). The `seat_offers_one_pending_uidx` partial unique index guarantees at most one pending row per registration, so the `Map` keyed by `registrationId` cannot silently drop an offer, and the query is served by that index.
- **No ticket leakage**: for `offered`, `toListRegistration` returns `waitlistPosition: null`. For `waitlisted` it returns `offerExpiresAt: null` even if an expiry is passed. All other statuses return both as `null`. The tests cover waitlisted ignoring the expiry and every other status nulling both fields. The 0046/0048 rules are unchanged (AC-5).
- **Only the caller's expiry**: the batch is keyed by the caller's own registration ids (from `findRegistrationsByEvents(member.id, …)` / `listMyRegistrations`). Admin list keeps `regs` empty, so no offer query runs there and `myRegistration` stays `null`. No `offerId` is added to any list surface, as the spec's invariants require.
- **Layering**: `domain/list-registration.ts` stays pure with no NestJS or DB, the store does the I/O in `infra`, and the service wires them. Nothing crosses modules, and no new module or dependency edge exists.
- **Detail unchanged**: `getMember` still uses `findPendingOffer` for the single event, and `toDetail` still overrides `myRegistration` with the full DTO (`offerId`, `offerExpiresAt`). The diff does not touch `EventsScreen.tsx` detail code (the timer at `:691-743`). Cancelled and completed events still force «Открыть» ahead of the `offered` branch, and the `offered` branch also wins over the `registerLabel` override on the next-upcoming card.
- **CTA honesty on the action**: the card only navigates. There is no accept or decline call from the card, which is the documented "same pattern as «Записаться»" tradeoff. The label is a promise of the next screen, and detail does deliver accept and decline. The spec and rationale state this tradeoff openly.
- Strings go through `packages/i18n` (`events.offeredCta`, `events.offeredCtaWithTime`), and domain tests were updated in the TDD style (explicit expected values, not recomputation).

## Test coverage

Covered:

- `toListRegistration`: offered with expiry, offered without a pending row, waitlisted ignoring an expiry, and every other status nulling the position and the expiry.
- `eventCardCtaLabel`: offered with remaining time, offered without expiry, offered with an expired expiry, and cancelled while offered.
- One service test for Home (`listUpcomingSummaries`) with an offered registration and a pending offer, asserting the batch call args and that the peers query is skipped.
- Existing service expectations updated to include `offerExpiresAt: null`.

Not covered:

- `listMine` and `listMember` offered enrichment.
- The store query (filtering, empty guard, keying).
- Service level "offered without pending row".
- A realistic multi-hour label (the blocking finding).
- AC-4 (card click goes to detail) has no automated test.

`verify.md` records a manual API check with a forced `offered` row plus a pending offer on `GET /v1/events` and `GET /v1/home`, and green typecheck and depcruise. I did not re-run them. The scope file marks "Verify it" as not done, so the `verify.md` checkboxes are ahead of the plan.

## Follow-up (author)

Applied before merge:

- Card remaining time uses `formatOfferRemaining` (hours and minutes, no seconds). Multi-hour test added.
- Offered with missing or past expiry now uses «Открыть» (AC-3 updated).
- Re-ran web CTA tests after the change.

Left as residual: extra `listMember` / `listMine` service tests; optional deploy order note; Promise.all nit.
