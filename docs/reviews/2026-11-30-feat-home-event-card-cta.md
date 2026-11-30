# Review, feat/home-event-card-cta, 2026-11-30

**Reviewed by**: Claude Sonnet 5.5 (author model not recorded)
**Scope**: 18 files (2 commits: `f1efdb3`, `27c667c`), feature-commits vs `feat/ui-parity-shell-home`
**Verdict**: Changes requested

## Summary

Spec 0043 adds `hostName` and a slim `myRegistration.status` to the Home next-event card and the events list. The server enriches both. A web helper, `showEventRegisterCta`, decides between «Записаться» and «Открыть». The implementation matches the spec's AC-1 to AC-5 and the security invariant: only the caller's own registration is attached, and no registration id leaks. `pnpm typecheck` passes. The main problems are an N+1 organizer lookup that the spec said to batch, and thin server-side tests for the exact invariants the spec names as critical.

## Major

### 🟠 `hostNameForEvents` is N+1 (2 queries per event), unbounded, and the spec said to batch, `apps/server/src/modules/events/application/events.service.ts:1091`

**Problem**: For every event id it calls `roles.listEventOrganizers(eventId)` and then `profiles.getDisplayNames(...)`, all inside `Promise.all`. That is 2N queries per request. The method is used by `listMember` (both tabs), `listAdmin`, `listForOrganizer` and `getNextEventSummary`. The spec's "Server enrichment (named seams)" says "batch organizers", and its Consequences section says "N organizer + registration lookups (batch where possible)". Only the registration lookup (`findRegistrationsByEvents`) is actually batched.
**Why it matters**: `listMember` has no pagination, so the `past` tab and the admin list grow without bound. Each Home or Events load fires an unbounded burst of concurrent queries and can exhaust the Postgres pool under load. This conflicts with the NFR headroom rule in AGENTS.md ("запас под NFR02/NFR13/NFR15 с первой фичи").
**Suggested fix**: Add a batch method on the `access` module's public API, for example `listOrganizersForEvents(eventIds)`, using `inArray(roles.scopeId, ids)`. Collect all organizer user ids and call `getDisplayNames` once. Group by event in memory and apply `pickHostName` per event. Keep the empty-ids short-circuit.

### 🟠 The spec's critical server scenarios are untested, `apps/server/src/modules/events/application/events.service.test.ts`

**Problem**: The tests only change signatures and assert the null defaults (`myRegistration: null`, `hostName: null`). Nothing covers these spec scenarios:

- A member with a registration gets `myRegistration: { status }` on a `listMember` item. The store mock returns an empty `Map`.
- A member with a registration gets `myRegistration: { status }` in `getNextEventSummary`.
- A user without an active membership gets `null`.
- Admin and organizer list items always have `myRegistration: null`. This is the AC-3 invariant.
- `hostName` is populated from organizers through the service (the `pickHostName` unit test does not exercise the wiring).
- The enrichment looks up by the caller's membership id only (spec AC-6, "Member list enrichment uses only that membership"). No test asserts the arguments passed to `findRegistrationsByEvents` or `findRegistration`.
  **Why it matters**: These are security-relevant branches (leaking another member's status), and AGENTS.md requires test-first for access and registration logic. A regression such as passing the wrong id would pass the current suite.
  **Suggested fix**: Add service tests that assert `findRegistrationsByEvents` is called with `(member.id, ids)`. Cover the mapped status, the no-membership case, the admin-null case, and a `hostName` case with two organizers. `findRegistrationsByEvents` has no store-level test either. Its filtering on `memberId` and `eventId` is the isolation guarantee, so a store test is worth adding if the project has store-level tests.

## Minor

### 🟡 Tie-break and CTA matrix only partially tested, `apps/server/src/modules/events/domain/host-name.test.ts`, `apps/web/src/features/events/event-card-cta.test.ts`

**Problem**: The spec lists "host order" and the full blocking set. `pickHostName` has no test for equal `grantedAt` with an `id` tie-break. `showEventRegisterCta` tests cover `registered`, `waitlisted` and `offered`, but not `attended` or `no_show`, which are in `BLOCKING`. They also do not cover `status: "published"` exactly at the `cutoffAt` boundary, where `now == cutoff` should give `false`.
**Why it matters**: The code is correct today, but the tie-break and boundary branches are unprotected.
**Suggested fix**: Add the missing cases.

### 🟡 `hostName` ignores the profile catalog visibility flags, `apps/server/src/modules/events/application/events.service.ts:1091`

**Problem**: Organizer display names are read via `getDisplayNames` with no check of `isListedInCatalog` or the visibility flags. `participantsPreview` in the same service does mask hidden members (around line 1228). The spec records this as an Assumed follow-up ("Confirm organizers visibility vs catalog hide"), and the detail screen already exposes organizers the same way.
**Why it matters**: AGENTS.md says "Видимость полей профиля определяет владелец". The list and Home cards now widen the surface to every member, including the past tab.
**Suggested fix**: Resolve the open question. If the organizer role is treated as public, document it in the spec. Otherwise apply the same visibility masking as the preview.

### 🟡 `getNextEventSummary(userId?)` makes the user optional, `apps/server/src/modules/events/application/events.service.ts:1035`

**Problem**: The optional parameter lets a future caller silently get `myRegistration: null`, so the CTA would be wrong («Записаться» for an already registered member). `HomeController` is the only caller today.
**Why it matters**: A cheap guard against silent misuse of an invariant the spec cares about.
**Suggested fix**: Make `userId` required, or return a distinct anonymous variant.

## Nits

- ⚪ `packages/contracts/src/index.ts:537`, `HomeNextEventSchema.status` re-lists the event status enum inline. `EventStatusSchema` is declared later at line 851. Hoist it above, as was done for `RegistrationStatusSchema`, to avoid drift.
- ⚪ `apps/server/src/modules/events/domain/host-name.ts:11`, `localeCompare` on `id` depends on the locale. Use a plain `<` / `>` comparison for deterministic ordering. ISO timestamps are fine either way.
- ⚪ `apps/server/src/modules/events/application/events.service.ts:798-810`, `getDetail` duplicates the organizer to `pickHostName` mapping that `hostNameForEvents` also builds. Extract a small shared mapper.
- ⚪ `apps/server/src/modules/home/http/home.controller.ts:32`, `getNextEventSummary` repeats `membership.findActiveByUserId`, which `getHomeForUser` already resolves, so Home does one extra lookup per request. Acceptable, but could be passed in.
- ⚪ `apps/server/src/modules/events/application/events.service.ts`, the spec names a `registrationStatusForEvents` seam, but the code has `store.findRegistrationsByEvents` plus inline mapping. Update the spec wording or add the named seam.
- ⚪ `apps/web/src/features/events/event-card-cta.ts:12`, `status: string` loses type safety. Use `EventStatus` from `@lcc/contracts`.

## Strengths

- The security invariant holds. Registration lookup is scoped by `membership.findActiveByUserId(userId)`, admin lists hard-code `myRegistration: null`, and only `{ status }` is exposed, with no registration id.
- The `showEventRegisterCta` logic is correct. The server enforces `cutoffAt < startAt`, so published past events never show «Записаться». Re-opening after `cancelled` / `offer_expired` is handled. The helper is pure, with an injectable `now`, test-first and used on both Home and Events.
- `RegistrationStatusSchema` is extracted once and reused in `MyRegistrationSchema`, which removes a duplicated enum.
- `findRegistrationsByEvents` is a single batched query that short-circuits on empty ids.
- Layering is respected. `pickHostName` is pure domain, contracts are the only API types the web code uses, and `pnpm typecheck` passes.
- Cards degrade safely: the `?? undefined` handling for `hostName` and the fallback to `events.openDetail` both behave correctly.

## Test coverage

`TESTS = configured`. The web CTA helper (`event-card-cta.test.ts`) and `pickHostName` (`host-name.test.ts`) have solid unit coverage, with the minor gaps noted above. The server enrichment paths (`listMember`, `getNextEventSummary`, admin and organizer lists, `hostNameForEvents`) are only exercised for their null or default outputs. Positive enrichment, the no-membership branch and the admin-null invariant are untested (see the Major finding). I did not run `vitest`, `lint`, or `depcruise`.

## Follow-up (same branch)

Majors addressed after review: `RoleGrantService.listOrganizersForEvents` batches organizers; `hostNameForEvents` uses one roles query + one `getDisplayNames`; enrichment tests cover listMember/home/admin invariants; CTA/hostName minor gaps and `getNextEventSummary(userId: string)` required. Residual: organizer visibility Assumed public (spec); store-level `findRegistrationsByEvents` test still optional.
