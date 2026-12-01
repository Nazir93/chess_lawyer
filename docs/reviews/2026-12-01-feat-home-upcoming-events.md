# Review, feat/home-upcoming-events, 2026-12-01

**Reviewed by**: Claude Sonnet 5.5 (author on Composer)
**Scope**: 13 files (2 commits), branch vs feat/home-event-card-cta
**Verdict**: Approve with nits

## Summary

Feature 46 / spec 0044 replaces `HomeResponse.sections.nextEvent` with `upcomingEvents[]` (cap 3). The store gets `findUpcomingPublished(now, limit)`. The service gets `listUpcomingSummaries`, which batches previews, hosts and the caller's registrations. `HomeController` and `HomeScreen` render a list of `EventCard`s. The server logic is a clean generalisation of the 0043 single-event path: the filters are unchanged, enrichment is membership-scoped, and no registration id leaks. No blockers or majors. The issues are: the "hard cap 3" invariant is only enforced by the default argument, the breaking contract change has no client-side tolerance for version skew, the cap/order tests are mock pass-throughs, and some dead code and stale docs remain.

## Minor

### 🟡 "Hard cap 3" invariant is not enforced in the service, `apps/server/src/modules/events/application/events.service.ts:1038`

**Problem**: Spec 0044 says "Cap is hard: never return more than 3". `listUpcomingSummaries(userId, limit = HOME_UPCOMING_LIMIT)` forwards any caller-supplied `limit` (only `Math.max(0, limit)`), and the store accepts any positive value. The test `listUpcomingSummaries("u1", 3)` even makes the parameter look like a tuning knob.
**Why it matters**: Today the only caller uses the default, so there is no production bug. Any future caller passing a large value turns Home into an unbounded feed. Each extra event adds a preview query, because `buildPreviews` issues one bounded query per event. That is a latent performance hazard on the hottest endpoint.
**Suggested fix**: Either clamp inside the service (`Math.min(limit, HOME_UPCOMING_LIMIT)`) or drop the `limit` parameter and use the constant. If the knob is kept, record in the spec that the cap is a default rather than a hard cap.

### 🟡 Breaking Home shape has no tolerance for client/server version skew, `apps/web/src/features/home/HomeScreen.tsx:189`

**Problem**: `fetchHome` casts `res.json() as HomeResponse` with no runtime validation, and there is no error boundary in `apps/web/src`. `upcoming.length` is read directly.

- A new web bundle against a not-yet-deployed API (two VPS, rolling deploy) gets `sections.upcomingEvents === undefined`. That throws `TypeError` and unmounts the whole app, not just Home.
- A stale PWA shell (the service worker caches the shell) against the new API reads `sections.nextEvent`, which is now `undefined`. The old code treats that as "no event", so members silently see "Пока нет анонсов" and lose the Register CTA.

**Why it matters**: The spec accepts the break, but it does not address deploy ordering or the PWA update window. The first failure mode is a white screen. The second misleads users for as long as the old shell lives.
**Suggested fix**: Deploy the API first, with this ordering noted in the release notes. Optionally parse with `HomeResponseSchema` in `fetchHome`, or use `home.sections.upcomingEvents ?? []`. A cheap safeguard is better than a crashed shell.

### 🟡 Cap and order tests are mock pass-throughs, SQL behaviour untested, `apps/server/src/modules/events/application/events.service.test.ts:~960`

**Problem**: Spec scenario "5 published → length 3, earliest three by startAt" is not covered. The service test "respects store order and passes limit" feeds 3 rows into a mocked store and asserts the same 3 come back, plus the `limit` argument. It cannot fail if the SQL filter, order or limit is wrong.

- `findUpcomingPublished` (status filter, `gt(startAt, now)`, `ORDER BY`, `LIMIT`) has no test at all.
- "Member registered on 2nd" is exercised with a single event, so cross-event isolation in the batch map is not verified.
- No web test for the empty state or the multi-card render (spec critical scenario "Home UI empty"). `verify.md` is entirely unchecked.

**Why it matters**: The correctness of the cap and the order lives in SQL, and nothing exercises it. Regressions there would pass CI.
**Suggested fix**: Add a store or integration test with more than 3 published, one past, one draft and one `registration_closed` event. Add a two-event test where only the second has a registration. Add a minimal HomeScreen render test, or complete the `/check verify` run.

### 🟡 Non-deterministic order on equal `startAt` combined with `LIMIT`, `apps/server/src/modules/events/infra/event.store.ts:414`

**Problem**: `.orderBy(asc(events.startAt)).limit(limit)` has no tiebreaker. The spec accepts DB order on ties, but with `LIMIT 3` a tie at the boundary can change which events are included, not only their order.
**Why it matters**: Two events at the same start time (parallel rooms or tournaments) can make Home flicker between requests or hide one of them. It is low probability, but fixing it costs one line.
**Suggested fix**: Add `asc(events.id)` as a secondary sort key.

### 🟡 Dead `findNextPublished` left behind, `apps/server/src/modules/events/infra/event.store.ts:382`

**Problem**: After `getNextEventSummary` was removed, `findNextPublished` has no callers. It survives as a thin wrapper, and the test mock still lists it (`events.service.test.ts:18`). The spec allows "thin unused", but it is still unreferenced API surface.
**Suggested fix**: Delete the method and the mock entry.

### 🟡 Context docs still describe the removed seam, `apps/server/AGENTS.md:37`, `apps/web/AGENTS.md:14`

**Problem**: `apps/server/AGENTS.md` still says "`events.getNextEventSummary`". `apps/web/AGENTS.md` still says "`nextEvent` as `EventCard`". `CHANGELOG.md` has no entry for the breaking Home contract change. The Events bullet in `apps/server/AGENTS.md` does not list spec 0044.
**Why it matters**: These files are canonical agent context, so stale entries mislead later work.
**Suggested fix**: Update them in `/sync` or `/document`. Do not touch the historical specs.

## Nits

- ⚪ `packages/i18n/src/index.ts:786`, the key `home.nextEventTitle` is now plural ("Предстоящие встречи"). Rename it (for example `home.upcomingTitle`) when the strings are next touched.
- ⚪ `docs/specs/0044-home-upcoming-events/index.md`, AC-4 and build step 4 claim OpenAPI regeneration. `packages/contracts/openapi.json` does not contain the Home schema, so nothing changed there. Reword the criterion.
- ⚪ `apps/server/src/modules/membership/application/membership.service.ts:232`, `[] as []` is consistent with the neighbouring `announcements` stub, but `as never[]` or a typed constant would read better.
- ⚪ `apps/server/src/modules/events/application/events.service.ts:1035`, `HOME_UPCOMING_LIMIT` is declared as a static between instance methods. Group it with the other class constants.

## Strengths

- `listUpcomingSummaries` reuses the batch seams from the 0043 list path (`buildPreviews`, `hostNameForEvents`, `findRegistrationsByEvents`) with one call each. There is no per-event N+1 for registration or host lookup, and no second CTA path.
- Security stays tight: registrations are looked up only for the caller's active membership. The DTO carries only `{ status }`, with no registration id and no other members' data.
- The store change is minimal. `findNextPublished` delegates to the new method, so the filter predicate lives in one place. `limit <= 0` short-circuits before the query, and `attachTournaments` is batched.
- The contract change is type-driven. `HomeResponseSchema` changes in one place, and the controller, membership stub, web screen and test fixture are all updated consistently. A repo-wide grep finds no leftover live `sections.nextEvent` consumers in code.
- `HomeScreen` keeps the CTA logic in `showEventRegisterCta` and uses the existing design tokens for the new list. The empty state and the "my events" link are preserved.

## Test coverage

`test signal = configured` (Vitest). Service-level coverage is reasonable:

- empty list, mapping of one row, and the `limit` argument forwarded to the store;
- `myRegistration` through the batch call for an active member, and no registration query without a membership;
- the `MembershipService.getHomeForUser` stub now asserts `upcomingEvents: []`.

Gaps:

- no test of `EventStore.findUpcomingPublished`, where the status filter, `startAt > now`, order and cap are enforced;
- the cap and order tests are tautological mock pass-throughs;
- no multi-event registration isolation case;
- no web test for the multi-card or empty render;
- `verify.md` is not yet run.

## Follow-up (same branch)

Minors addressed after review: hard cap (no caller `limit` arg); Home `upcomingEvents ?? []`; store order tie-break `id`; removed unused `findNextPublished`; multi-event registration isolation test; AGENTS + CHANGELOG updated. Residual: no SQL-level store integration test for the LIMIT clause.
