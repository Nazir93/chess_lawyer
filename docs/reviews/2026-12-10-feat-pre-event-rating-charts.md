# Review, feat/pre-event-rating-charts, 2026-12-10

**Reviewed by**: Claude Sonnet (author on Composer, Grok Build)
**Scope**: 8 files (2 code, 6 docs incl. new spec dir), branch vs main (working tree uncommitted on top of merge base `9a8aabb`)
**Verdict**: Changes requested (major addressed in follow-up commit: standings `preEventRating` from ledger `oldRating`)

## Summary

The change adds a pure client helper `preEventRating(row) = rating − ratingDelta` and routes S09's histogram and scatter through it. Code is small, tidy and unit tested (4 tests pass). The headline problem is the premise: standings `rating` is the member's **current** LCC rating (all events), while `ratingDelta` is only **this** tournament's delta, so the subtraction equals the ledger `oldRating` only for the member's most recent rated tournament. For any older evening on S09 the chart can now show a number that was never the member's rating. The spec states the equivalence as fact, not as an Assumed.

## Major

### 🟠 `rating − ratingDelta` is not ledger `oldRating` once the member has played later rated events, `apps/web/src/features/events/evening-charts.ts:25-35`

**Problem**: The server fills `rating` from `RatingReadService.listCurrentByMemberIds` (`member_ratings.lccRating`, current) and `ratingDelta` from `listDeltasForTournament` (latest run of this tournament only) (`tournaments.service.ts:420-448`, `rating-read.service.ts:12-31`). The helper comment and spec 0062 ("ledger oldRating ≡ current − delta") hold only when no later rated tournament moved the member. S09 is a completed-event screen, so older evenings are the normal case. Example: pre 1500, +20 at event A (1520), −40 at event B (1480); viewing A gives 1480 − 20 = 1460, not 1500. Also, the displayed delta can come from a recalculation run, not the original, which compounds this.
**Why it matters**: The feature's whole purpose is accurate "ratings people brought into the evening". For older evenings the result is arguably _less_ faithful than the 0061 fallback in some cases (e.g. a member who moved only through other events gets shifted by an unrelated delta), and the mix of members with and without a delta on one chart is inconsistent. The doc claim "same numeric result as ledger oldRating" (rationale.md) is false in general. Also the fallback behaviour AC-4 mixes semantics inside one histogram.
**Suggested fix**: Either (a) expose ledger `oldRating` for this tournament's latest run on the standings row (small server + contracts change; the data is already in `rating_ledger`; spec 0062 AC-3 and scope would need updating via `/architect`), or (b) keep the client derivation but restrict it to what is true: record it in the spec as **Assumed** with the explicit limitation "exact only when no later rated event exists", fix the rationale wording, and consider applying it only to the member's latest rated event (not derivable on client today, so (a) is preferable). At minimum correct the Negative consequences, which currently mention only the fallback drift.

## Minor

### 🟡 Spec and docs overstate equivalence, `docs/specs/0062-pre-event-rating-charts/index.md:28-33`, `rationale.md`

**Problem**: "ledger oldRating ≡ newRating − delta" is correct, but the spec substitutes current `rating` for `newRating` without flagging it. The Assumed line says rating is "post calc current LCC", which is not the same as post-this-calc.
**Why it matters**: Future readers and `/check verify` will trust the claim; follow-up "Persist true start of event snapshot" is the only place the gap is hinted at.
**Suggested fix**: Reword Assumed/Consequences as described in the Major finding.

### 🟡 No UI cue that charts show pre-event rating, `packages/i18n/src/index.ts:586-596`

**Problem**: Titles ("Состав по рейтингу", "Рейтинг и результат") and aria text do not say the rating is pre-event (or approximate). Members comparing the chart with S12/standings Δ see numbers that differ from the displayed `rating` column.
**Why it matters**: Looks like a data bug to users; also fallback members silently use a different basis.
**Suggested fix**: Short caption or aria wording ("рейтинг до вечера"), strings in `packages/i18n`.

### 🟡 Test gaps around edge/mixed cases, `apps/web/src/features/events/evening-charts.test.ts:21-28`

**Problem**: No tests for `ratingDelta: 0`, `NaN`/`Infinity` delta (the `Number.isFinite` branch the spec AC-1 calls out), a result crossing a band boundary downward (negative delta moving a member into a lower band than current), or a row with `rating: null` but non-null delta in the histogram/scatter paths (only in the helper test). Existing histogram/scatter tests cover one delta row each.
**Why it matters**: AC-1 explicitly specifies the finite check; it is unexercised for non-finite delta.
**Suggested fix**: Add a few table cases (zero, non-finite delta, boundary crossing both directions).

### 🟡 Repo state: changes are uncommitted and docs bookkeeping is ahead of review, `docs/scope/stage2.md:471-483`

**Problem**: Working tree changes are not committed (AGENTS.md: commit per milestone) and the spec dir is untracked. Scope marks Verify/Test done while Review is pending (expected), but 0062 status is "In Progress" while the 0061 follow-up is already ticked `[x]`.
**Why it matters**: The 0061 follow-up is closed even though the true snapshot (ledger oldRating) was the original ask and is still open as a follow-up in 0062.
**Suggested fix**: Keep the 0061 tick, but reference the limitation; commit the milestone before `/document`.

## Nits

- ⚪ `apps/web/src/features/events/evening-charts.ts:25` comment says "ledger oldRating ≡ current − delta"; rephrase as an approximation.
- ⚪ `apps/web/src/features/events/evening-charts.ts:27-29` `ratingDelta` is documented as integer by contract; `Number.isFinite` accepts floats and the helper would return a non-integer if misused. Harmless.
- ⚪ `apps/web/AGENTS.md:17` line is already very long; fine to keep but the Events bullet keeps growing.

## Strengths

- Correctly scoped: pure, client-only helper in `features/events`, no new contracts/Nest surface, no layering or depcruise risk; types come from the existing standings shape.
- Null handling is careful: null/non-finite rating stays null (no fabricated 1200), missing or null delta falls back without NaN, band function still total.
- Helper is reused by both histogram and scatter, so the two charts cannot diverge; existing tests were updated to demonstrate behaviour change (1520/+20 → r1400 band, scatter x 1500).
- Specs, scope, CHANGELOG and `apps/web/AGENTS.md` updated consistently; Assumed/fallback behaviour was at least partly disclosed.

## Test coverage

`evening-charts.test.ts` (Vitest, 4 tests, passing) covers `preEventRating` happy path, negative delta, null/missing delta and null rating, plus one delta row each in histogram and scatter. Missing: zero and non-finite delta, band-boundary crossings, and any test that exercises the real-world multi-event case (which is where the logic is wrong). No component-level test that S09 passes `ratingDelta` through (`EventsScreen.tsx:359-371` passes `standings.standings` directly, which does carry the field via the contract; type-compatible).
