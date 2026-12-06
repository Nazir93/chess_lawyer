# Review, feat/standings-row-rating (feature 53 / spec 0051), 2026-12-06

**Reviewed by**: Claude Opus (author on Composer)
**Scope**: 13 files, uncommitted (only the 0051 slice; auth/handoff and 0050 past EventCard hunks in the same working tree were not reviewed)
**Verdict**: Changes requested

## Summary

The change adds an LCC rating and a catalog-gated avatar to each row of the member S09 standings. It also fixes a real privacy bug: before this change, member standings returned unmasked real names for members hidden from the catalog. The rating comes from one batched call through `STANDINGS_RATING_PORT`, which `tournaments` owns and the global `HomeModule` binds, so there is no Nest import from `tournaments` to `rating`. Typecheck, depcruise and the two new unit tests pass. The main issue is how the Nest cycle was avoided: the bridge reaches into the rating module through a newly exported `RatingStore`. That store is the infra repository and includes write methods, so exporting it weakens the "rating is the sole writer" boundary for every module. The other findings are small: hidden rows still carry the membership number, the S09 wire skips `fileUrl`, and `StandingsRow` now always renders an avatar on screens outside this spec's scope.

## Major

### 🟠 `RatingStore` (write-capable infra repository) exported as rating's public API, `apps/server/src/modules/rating/index.ts:3`, `apps/server/src/modules/rating/rating.module.ts:24`, `apps/server/src/modules/home/application/standings-rating.bridge.ts:11-22`

**Problem**: To get past the `TournamentsService` → port → `RatingService` → `TournamentsService` instance cycle, the bridge injects `RatingStore` directly. To make that work, `RatingStore` is now exported from `rating/index.ts` and from the `RatingModule` `exports`. `RatingStore` is the module's infra layer and includes writers (`ensureMember`, ledger and current-rating inserts and rebuilds). The bridge also copies `RatingService.listCurrentByMemberIds` line for line.
**Why it matters**: AGENTS.md says "`rating` единственный пишет протокол рейтинга" and "Наружу только `index.ts`". The intent is that the public surface is application services, not repositories. Now any module that imports `RatingModule` can write `member_ratings`/`rating_ledger`, and depcruise will not catch it because the import goes through `index.ts`. Spec 0051 build plan step 2 also says "provide via RatingService", so the implementation drifts from the approved design. The duplicated mapping means any future change, such as applying `START_RATING` for missing rows, has to be made in two places.
**Suggested fix**: Add a narrow read-only application service in `rating` (for example `RatingReadService` with `listCurrentByMemberIds`) that depends only on `RatingStore` and not on `TournamentsService`. Export that service instead of `RatingStore`, make `RatingService.listCurrentByMemberIds` delegate to it, and bind `STANDINGS_RATING_PORT` in `HomeModule` with `useExisting: RatingReadService`. The bridge class then disappears. Update the spec's build plan and Decision to record why a read service exists, which is the cycle.

## Minor

### 🟡 Hidden members still expose `membershipNumber` in member standings, `apps/server/src/modules/tournaments/application/tournaments.service.ts:429`

**Problem**: `enrichMemberStandings` masks `displayName` and `avatarUrl` for catalog-hidden members but still returns `membershipNumber: lab?.number` for every row. The S09 UI never renders it, because `displayName` is always set now, so the number is only visible in the API response.
**Why it matters**: The member who hid from the catalog gets a stable identifier (`LCC-####`) published next to their result and rating. That conflicts with the 152-ФЗ minimization rule and with AC-3's intent ("hidden → hidden label"). Admins already have an unmasked path.
**Suggested fix**: For non-visible rows, set `membershipNumber` to `undefined` (or omit it), and add an assertion to the hidden-member test case.

### 🟡 S09 passes the server-relative `avatarUrl` straight to `<img>`, `apps/web/src/features/events/EventsScreen.tsx:353`

**Problem**: `avatarSrc={row.avatarUrl}` uses the raw `/v1/files/:id/content` path. Every other avatar call site in `apps/web` goes through `fileUrl()`, which adds the `API_BASE` prefix and passes absolute URLs through unchanged. That includes `previewAvatars` in this same file at line 64, Rating, Catalog, Home and Profile.
**Why it matters**: The current deploys serve the API same-origin, so this works today. With a `VITE_API_URL` override, or if the server ever returns an absolute or signed URL, S09 avatars break while every other screen keeps working.
**Suggested fix**: Use `fileUrl(row.avatarUrl) ?? undefined`, the same as line 64.

### 🟡 `StandingsRow` now always renders an avatar, which changes Home S06 and the 0050 podium, `packages/ui/src/components/club.tsx:259-271`

**Problem**: The `lcc-row--with-avatar` class and `<Avatar>` are unconditional, so every existing `StandingsRow` caller now shows an initials circle. That includes Home "recent results" (`HomeScreen.tsx:314`), the past `EventCard` podium (`club.tsx:91`) and the Gallery. Hidden rows show "СУ" initials.
**Why it matters**: The spec scope table says "Past list podium avatars (0050 untouched)" and does not mention Home, so this is an unreviewed visual change on two other surfaces. It also makes the podium inside the compact past card wider.
**Suggested fix**: Render the avatar column only when the caller opts in, for example when `avatarSrc !== undefined` (S09 passes `null` explicitly) or through a `showAvatar` prop, and apply `lcc-row--with-avatar` only in that case.

### 🟡 Catalog-mask rule and hidden label duplicated within the same service, `apps/server/src/modules/tournaments/application/tournaments.service.ts:34`, `:317`, `:338-349`, `:417-424`

**Problem**: The nested ternary `lab ? (visible ? name || number : HIDDEN) : HIDDEN` appears in both `getPublishedTop3ByEventIds` and `enrichMemberStandings`. The label also exists twice in this file: the module-level `HIDDEN_STANDINGS_LABEL` and a local `HIDDEN` constant. A third copy, `HIDDEN_LABEL`, lives in `rating.service.ts`.
**Why it matters**: AGENTS.md says "не копировать правила в два места". The next change to masking, such as a new visibility flag or the English label, has to be applied in several places and will drift.
**Suggested fix**: Extract one pure helper, for example `maskedStandingName(label, flags, names)`, in the tournaments domain or next to `isListedInCatalog` in profiles. Use it from both methods with a single label constant.

### 🟡 Redundant labels and names queries on every standings request, `apps/server/src/modules/tournaments/application/tournaments.service.ts:380`, `:407-412` vs `:694-697`

**Problem**: `getStandings` → `loadBundle` already fetches `membershipLabels` and `getDisplayNames` to build unmasked names. `enrichMemberStandings` then fetches both again for the same member ids, so each member S09 view makes two extra DB round-trips.
**Why it matters**: The cost is small per request, but S09 is a hot member screen and the work is wasted. It is not an N+1, because both calls are batched.
**Suggested fix**: Have `loadBundle` return the `labels` and `names` maps it already has, or give it a flag to skip name resolution on the member path, and reuse them in the enrichment.

### 🟡 Spec 0051 out of sync with the implementation, `docs/specs/0051-standings-row-rating/index.md:74`, `:3`

**Problem**: Build plan step 2 says the port is provided "via RatingService", but the code uses a `RatingStore` bridge. Status is still "In Progress" even though every build step is ticked and `verify.md` is all green. The decision that hidden members still show their rating, which the test asserts at `standings-enrichment.test.ts:110`, is not written in the spec.
**Why it matters**: The spec is the record `/sync` and later reviewers rely on, and the "rating visible while hidden" behavior is a privacy decision that should be explicit. It does match the S12 leaderboard, which shows rating for hidden members.
**Suggested fix**: After fixing the Major, update step 2 and the Decision, add one line to AC-3 saying rating stays visible for hidden members (consistent with the leaderboard), and move Status to the right value.

### 🟡 Enrichment tests miss several branches, `apps/server/src/modules/tournaments/application/standings-enrichment.test.ts`

**Problem**: The tests cover the visible+hidden mask, the batch-once check and the unbound port. They do not cover: a member with the port bound but no rating row (the spec's "no rating row" scenario; only the unbound-port case yields `null`), a row with no membership label (falls back to the hidden label and null avatar), a visible member with no avatar file, a visible member with an empty display name (falls back to number), and an empty standings list (early return). There is also no test for the `StandingsRow` avatar/rating rendering.
**Why it matters**: This is branching privacy logic, and the spec's critical scenario table lists "no rating row for member" separately from "port not bound".
**Suggested fix**: Add the missing cases, especially the bound-port missing-row case and the no-label case, and add a `membershipNumber` assertion once the first Minor is fixed.

## Nits

- ⚪ `packages/contracts/src/index.ts:1067-1069`: `rating` uses `.optional().nullable()` and `avatarUrl` uses `.nullable().optional()`. Pick one order.
- ⚪ `apps/server/src/modules/tournaments/application/tournaments.service.ts:44-46`: with `@Optional()`, a dropped `HomeModule` binding silently removes ratings with no error. This matches the existing `MEMBER_RATING_PORT` pattern, but a small Nest wiring test (compile `AppApiModule` and assert the port resolves) would catch a regression.
- ⚪ Missing rating row → `null` here, while the S12 leaderboard falls back to `START_RATING` (1200) for the same member. The spec allows this, but the two screens can disagree for a member who has never been seeded.

## Strengths

- It fixes a pre-existing privacy leak: member standings used to return real names of catalog-hidden members. They are now masked with the same `isListedInCatalog` rule as the leaderboard and the past podium.
- The batching is correct: one `Promise.all` covers names, flags, avatars and ratings, with no N+1. The port is a clean `tournaments`-owned token, so depcruise stays green and the `tournaments` → `rating` Nest cycle stays closed. Degrading to `null` when the port is unbound keeps the worker and test contexts working.

## Test coverage

The two new unit tests in `standings-enrichment.test.ts` pass. They check the visible/hidden mask, that the rating port and the avatar batch are each called exactly once, and that ratings are `null` when the port is unbound. Server typecheck and `pnpm depcruise` are green. Untested: the bound-port missing-row path, the no-label fallback, visible-without-avatar, the empty-name fallback, `membershipNumber` handling for hidden rows, the real Nest DI wiring of `STANDINGS_RATING_PORT` (verified only manually per `verify.md`), and the `StandingsRow` avatar/rating rendering in `@lcc/ui`. `openapi.json` is a stub that does not include standings, so no regeneration was needed.
