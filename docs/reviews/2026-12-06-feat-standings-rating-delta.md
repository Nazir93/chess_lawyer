# Review, feat/standings-rating-delta (feature 55, spec 0053), 2026-12-06

**Reviewed by**: Claude Opus (author on Composer)
**Scope**: 9 files, uncommitted (only the spec 0053 slice; 0050 / 0051 / 0052 hunks in the same working tree were not reviewed)
**Verdict**: Changes requested

## Summary

The change adds an optional `ratingDelta` to each S09 standings row. It is read from this tournament's latest rating-ledger run through `STANDINGS_RATING_PORT` / `RatingReadService.listDeltasForTournament`, fetched in the same `Promise.all` batch as the other enrichment reads, and shown in `StandingsRow` with the S12 green/red tone. The plumbing is clean: no Nest cycle, no N+1, it reuses ledger truth, and the targeted tests plus typecheck pass. The main issue is that the spec promises "unrated evening → Δ hidden", but the code relies only on the ledger having no run. Older runs stay in the ledger, so an unrated or corrected tournament can still show a stale Δ, and the sibling rating read paths already guard against this. The other findings are smaller: the delta formatting is duplicated in `@lcc/ui`, the Δ has no accessible label, and the scenarios the spec lists are not all tested.

## Major

### 🟠 Δ shown for unrated tournaments when a stale ledger run exists, `apps/server/src/modules/tournaments/application/tournaments.service.ts:413-424`

**Problem**: `enrichMemberStandings` always calls `listDeltasForTournament`, and `RatingReadService.listDeltasForTournament` (`rating-read.service.ts:25-33`) returns whatever the latest `rating_ledger` run for that tournament holds. It never checks `ratingPolicy`. The ledger is append-only ("history kept"), and a rebuild only writes new runs for tournaments it actually applies. So the latest run stays stale in these cases:

- `ratingPolicy` is flipped rated → unrated after a run. `EventsService.update` → `upsertTournament` allows this while the event is `draft`/`published`, and tournament publish does not require a completed event. `replayPublished` then skips the tournament, and the old run stays "latest".
- A correction leaves zero scoring games. `applyTournament` returns `no_games` with no new run, while `rebuildAll` has already reset current ratings, so the shown Δ no longer matches any contribution.
- The window between republishing a correction and the async outbox `rebuildAll`. The rows show the new points next to the old run's Δ.

The other rating read paths guard on policy: `RatingService.attachHistoryDeltas` (`rating.service.ts:71`) and `deltasForMembers` (`:191`). On the same S09 screen, `ShareEveningSection` gets its Δ from catalog history (guarded), so the table and the share card can disagree.
**Why it matters**: The spec summary says "If the evening was unrated or the ledger has no run yet, the Δ chrome stays hidden", and the user story says "I must not invent Δ". Showing a rating change for an unrated evening damages trust in the internal rating. The trigger cases are rare, but the fix costs one line.
**Suggested fix**: In `enrichMemberStandings` (or `getStandings`, where `bundle.tournament.ratingPolicy` is already loaded), skip the delta call and use an empty map unless `ratingPolicy === "rated"`. Pass the policy in, or skip at the call site, so `rating` does not depend on `tournaments`. Add the missing "unrated tournament → all `ratingDelta` null, port delta method not called" test. The transient correction window is acceptable if documented in the spec under Consequences.

## Minor

### 🟡 Delta formatting and tone rule duplicated in `@lcc/ui`, `packages/ui/src/components/club.tsx:268-283`

**Problem**: `StandingsRow` re-implements the sign formatting (`+N` / `String(n)`) and the positive/negative/zero tone. These already live in `apps/web/src/features/rating/format.ts` (`formatRatingDelta` → `@lcc/i18n` `formatDelta` with `Intl` `signDisplay`, plus `ratingDeltaTone`). S09 passes the raw `ratingDelta` and also the label and tone (`EventsScreen.tsx:353-359`), so in practice the fallback is dead code. If anyone ever relies on it, the output can differ from S12 (ASCII `-` versus the locale minus, and a different zero handling).
**Why it matters**: The root AGENTS.md says not to copy rules into two places. `RatingRow` and `ShareEveningCard` already take a label plus tone only, so `StandingsRow` now has a different API from its siblings.
**Suggested fix**: Drop the raw `ratingDelta` prop and keep `ratingDeltaLabel` + `ratingDeltaTone`, like `RatingRow`. Alternatively, have the fallback call `formatDelta` from `@lcc/i18n` (allowed in `packages/ui`) and remove the local tone ladder.

### 🟡 Δ has no accessible label and relies on colour, `packages/ui/src/components/club.tsx:296-311`

**Problem**: The meta line renders as `1500 +20` with only a colour change. Screen readers read two bare numbers, and colour-blind users lose the tone (the sign survives, but "Δ" is never stated). AC-4 says "shows a tone **labeled** Δ".
**Why it matters**: It is ambiguous next to the points column and only partly meets AC-4.
**Suggested fix**: Add an i18n string (for example `rating.deltaA11y`, "изменение рейтинга {value}") as an `aria-label` or visually hidden prefix on the delta span. Optionally add a visible `Δ` glyph if the design refs show one.

### 🟡 Not every critical scenario in the spec is tested, `apps/server/src/modules/tournaments/application/standings-enrichment.test.ts:130-208`

**Problem**: The spec's "member missing in run → that row null" scenario has no test with a partial map, where one member has a Δ and the other does not. The "no run" test only has the whole map empty. The "port unbound" test (`:182`) does not assert `ratingDelta: null`. There is no unrated-policy test (see the Major finding). `RatingReadService`'s `memberIds.length === 0` early return is also untested.
**Why it matters**: These are branching cases the spec names. Each is a one-liner to cover, and none would catch a regression today.
**Suggested fix**: Add a partial-map test (M1 present, M2 absent → M2 `ratingDelta: null`), assert `ratingDelta: null` in the unbound-port test, and add a test that an empty member list makes no store calls.

### 🟡 New hot-path consumer of an unindexed ledger query, `apps/server/src/modules/rating/infra/rating.store.ts:46-54`

**Problem**: `latestRunForTournament` filters `rating_ledger` by `tournament_id` and orders by `calculated_at DESC, id DESC`. The only indexes are `(member_id, calculated_at)` and `(calculation_run_id)` (`db/schema/rating.ts:34-35`). The ledger is append-only and grows by a full set of rows on every `rebuildAll` (every correction or republish). This query now runs on every S09 open.
**Why it matters**: The query degrades linearly with ledger history on a member read path (NFR02 latency budget). The problem predates this change (history and leaderboard already use the query), but this change makes it more frequent.
**Suggested fix**: Add a migration with an index on `(tournament_id, calculated_at DESC, id DESC)`. This can be a follow-up item in spec 0053 if it is out of scope here.

### 🟡 Two sources for the viewer's own Δ on one screen, `apps/web/src/features/events/EventsScreen.tsx:204-216`

**Problem**: The share card still gets the viewer's Δ through an extra `getCatalogMember` round trip (catalog history). The standings row for the same member now carries `ratingDelta` from the same ledger. The two can diverge: catalog visibility, the policy guard in the Major finding, or one of the two requests failing.
**Why it matters**: The same number can appear twice on S09 with two different values, and there is an extra network call.
**Suggested fix**: Take the viewer's Δ from their own standings row, matched by `memberId`, once the policy guard is in place. Keep the catalog call only for the avatar fallback. A follow-up is fine.

## Nits

- ⚪ `apps/server/src/modules/tournaments/application/tournaments.service.ts:413`, `emptyRatings` is also used as the empty _deltas_ result. A neutral name such as `emptyMap` reads better.
- ⚪ `apps/server/src/modules/tournaments/application/standings-rating.port.ts:1`, the token doc still says "batch current LCC ratings" only. Mention Δ as well.
- ⚪ `packages/contracts/src/index.ts` (`ratingDelta`), `.optional().nullable()` is consistent with `rating`. The server always sends the key, so a one-line note on why `optional` is kept (older payloads or admin reuse) would prevent someone from "tidying" it later.

## Strengths

- Clean boundary design: `tournaments` owns the port type, `home` binds it to `RatingReadService`, and `RatingReadService` has no `tournaments` dependency. This adds no Nest cycle and no new module (AC-3, AC-5).
- Correct batching: one ledger lookup plus one `deltasInRun` `IN (...)` query, run in parallel with the profile and rating reads through `Promise.all`. The tests assert exactly one port call with the member ids, and the no-run path short-circuits without touching `deltasInRun`.
- Reuses ledger truth (`deltasInRun`) instead of recomputing Elo, so the protocol stays the single writer and source, as the `rating` rule requires. Catalog masking stays intact (name, number, and avatar hidden; rating and Δ non-identifying, consistent with S12).

## Test coverage

I ran `rating-read.service.test.ts` (2 tests) and `standings-enrichment.test.ts` (4 tests): all pass. Typecheck is green for server, web, ui, and contracts. The standings schema is not part of `openapi.json`, so there is no OpenAPI diff. Covered: the batched happy path with positive and negative Δ on visible and hidden members, the no-run path (all null, `deltasInRun` not called), and the unbound port. Untested: the partial-map "member missing in run" scenario from the spec, unrated-policy suppression (the Major finding), the empty-member early return, and the S09 wire / `StandingsRow` delta rendering (`packages/ui` has no component tests; the web feature could cover the label/tone mapping cheaply).
