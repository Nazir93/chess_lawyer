# Review, feat/evening-analytics-charts, 2026-12-10

**Reviewed by**: Claude Sonnet (author on Composer, Grok Build)
**Scope**: 15 files, branch vs main (1 commit `b6a3663` + 1 uncommitted edit to `docs/specs/0061-evening-analytics-charts/verify.md`)
**Verdict**: Approve with nits

## Summary

Adds a client-only rating-band histogram and a rating vs score-rate scatter to S09 under the evening MetricTiles. Pure helpers live in `apps/web/src/features/events/evening-charts.ts`. Two small inline-SVG/CSS primitives are added to `@lcc/ui`, and RU strings go through `@lcc/i18n`. The change is small and layered correctly (domain math in the feature, presentation in `ui`, no new API, no chart dependency). Web tests for the helpers (3 tests) and `tsc --noEmit` pass locally. The weaknesses are semantic and UX: the "novice" band conflates unknown ratings with real sub-1200 ratings, and the charts have no axis labels, so they are hard to read. Component-level behavior is untested. None of these block merge.

## Minor

### 🟡 "novice" band conflates unknown rating with real sub-1200 ratings, `apps/web/src/features/events/evening-charts.ts:26`

**Problem**: `ratingBand` sends `null`/`undefined`/non-finite ratings and genuine ratings `< 1200` to the same `novice` band, labelled "до 1200" (`packages/i18n/src/index.ts`, `histBand.novice`). AC-2 says null should be labelled as a provisional 1200 band. The server starts everyone at 1200 and `provisional` means fewer than 10 rated games (`PROVISIONAL_GAMES`), which is not exposed on standings rows. So "novice" in practice means "dipped below the start rating, or has no `member_ratings` row". It does not mean new players. The test at `evening-charts.test.ts:11-12` locks in the conflation.
**Why it matters**: The histogram label tells members something different from what the data means. Brand-new players at exactly 1200 land in "1200–1399", and unknown ratings are silently counted as "до 1200".
**Suggested fix**: Decide the intended semantics and record it in the spec's Assumed block. Either split "unknown" into its own bucket or omit it from the histogram (with a count note), or keep one bucket but name it for what it is (for example "до 1200 / нет рейтинга"). Align AC-2 wording with whatever is chosen. Note that `evening-charts.test.ts:11-12` would then need updating.

### 🟡 Charts have no axis labels or tick values and expose no data to assistive tech, `packages/ui/src/components/club.tsx:344-417`

**Problem**: `StrengthScatter` draws two bare axis lines and dots. There are no tick labels, no min/max rating and no 0/50/100% markers, and the x-range is data-dependent (`minR..maxR`), so positions mean nothing to a reader. Both components use `role="img"` with a static `aria-label`. That hides the inner counts from screen readers, and the label doesn't carry any values. `RatingHistogram` relies on a `title` tooltip, which does nothing on touch (the primary Mini App input). Band labels use `0.65rem` (about 10px), small for a content label.
**Why it matters**: AC-4 asks for "accessible labels", which is met only nominally. The scatter's stated purpose, seeing who over- or under-performed, can't be read off it. This is an in-club product, so legibility matters.
**Suggested fix**: Add min/max rating labels on the x axis and 0%/100% (or a 50% reference line) on the y axis, passed in as props so i18n stays outside `ui`. Make the accessible name carry a summary (for example the counts per band), or add a visually hidden list/table. Raise the label size to the design token minimum.

### 🟡 Scatter degenerate cases, `packages/ui/src/components/club.tsx:371-410`

**Problem**: When all points share one rating (or there is a single point), `span` falls back to 1 and every dot gets `x = pad`, so the dots sit on top of the y axis line. Identical (rating, rate) points overlap exactly with no density cue. `Math.min(...points.map())` spreads an array, which is fine at club scale but is worth noting.
**Why it matters**: A typical small evening can have a narrow rating spread, and the chart will look broken or empty.
**Suggested fix**: Centre the points (or pad the domain ±N rating points) when `maxR === minR`, and use a slightly translucent fill so overlaps show.

### 🟡 Histogram bars draw for zero counts, `packages/ui/src/components.css:536`

**Problem**: `.lcc-hist__bar` has `min-height: 0.25rem`, so a band with count 0 still shows a visible bar.
**Why it matters**: It misreads as "one or a few" next to the numeric label "0", and the bar is meant to encode the count.
**Suggested fix**: Hide the bar (or use a muted/hairline style) when `count === 0`, and keep the min-height only for counts of 1 or more.

### 🟡 Score-rate counts byes as played games, `apps/web/src/features/events/evening-charts.ts:55`

**Problem**: Server standings give a `bye` a win (`wins: 1`, 1 point) (`apps/server/src/modules/tournaments/domain/standings.ts:28`). `games = wins+draws+losses` therefore counts a bye toward the `>= 3` threshold and toward the score rate. A player with 2 real games and a bye plots as a 3-game point.
**Why it matters**: This slightly inflates apparent over-performance. The spec defines the formula this way, so it is a spec limitation rather than an implementation bug.
**Suggested fix**: Acknowledge it in the spec's Assumed block, or add a follow-up to expose played-games (excluding byes) from standings.

### 🟡 Rating on the row is the post-event current rating, `docs/specs/0061-evening-analytics-charts/index.md:31`

**Problem**: `rating` comes from `listCurrentByMemberIds` (current rating, including this tournament's delta, and later events for older evenings). Both charts therefore show rating after the fact, and the scatter's "over/under-performed vs rating" is biased, because the result is already baked into the x value. This is acknowledged as Assumed in the spec and follow-ups, so it is not a defect.
**Why it matters**: The histogram for an old evening changes over time. The UI copy ("Состав по рейтингу") gives no hint that the rating is current rather than as of the event.
**Suggested fix**: Keep the follow-up "Pre event rating snapshot on publish" prominent. Optionally soften the copy so it says "текущий рейтинг".

### 🟡 No tests for the UI primitives or the S09 wiring, `packages/ui/src/components/club.tsx`

**Problem**: `RatingHistogram` (max-normalisation, `Math.max(1, …)`) and `StrengthScatter` (empty state, coordinate mapping, degenerate span) have branching logic but no tests. `EventsScreen` wiring (render only when `standings.standings.length > 0`, `HIST_BAND_KEYS` mapping) is also uncovered. Helper tests have no case for `NaN`/`Infinity`, a clamped `points > games`, or an exactly-3-game boundary.
**Why it matters**: Test signal is `configured`, and these are the places where the findings above would show up (zero-bar, collapsed span).
**Suggested fix**: Add small render tests (or at least pure coordinate-mapping tests) for the primitives and one screen-level test for the visible/hidden branch. Extend the helper tests with the boundaries above. (For `/test` to pick up; not written here.)

### 🟡 verify.md overstates what was verified, `docs/specs/0061-evening-analytics-charts/verify.md:5`

**Problem**: The uncommitted edit ticks "Completed S09 with standings shows histogram + scatter" and "MetricTiles unchanged" and records every AC as "met". The same line says "live seed visual still optional on staging", and no run in a real browser or screenshot is referenced. Only unit tests and typecheck were run (I re-ran the web tests and typecheck: green; `depcruise` was not re-run here).
**Why it matters**: `/check verify` is meant to drive the real app, so ticking the UI boxes without that reduces the signal of the gate.
**Suggested fix**: Leave the two UI boxes unchecked, or record a real visual pass (Mini App viewport, dark and light themes) before ticking.

## Nits

- ⚪ `apps/web/src/features/events/EventsScreen.tsx:352`, `buildRatingHistogram(...)`/`buildStrengthScatter(...)` run on every render; wrap in `useMemo` or compute once beside `standings` (cheap, but it is also in the render path of a long screen).
- ⚪ `apps/web/src/features/events/EventsScreen.tsx:352`, the `standings.standings.length > 0` guard is inside a block that already requires `standings?.eveningStats`; check this matches the intended "standings exist" condition (`hasStandings`) used elsewhere on the screen.
- ⚪ `packages/ui/src/components/club.tsx:350`, `bands` is typed with `id: string` rather than a generic or narrow id, so the `HistogramBandId` mapping in `HIST_BAND_KEYS` isn't enforced across the boundary (it is fine today).
- ⚪ `packages/ui/src/components/club.tsx:391`, SVG geometry constants (`280/140/12`, `r={4}`) are magic numbers; name them or hoist them to constants.
- ⚪ `packages/ui/src/components/club.tsx:402`, the `key` includes the index, which makes the rating/rate parts redundant; `key={i}` or a stable id would be clearer.

## Strengths

- Correct layering per `AGENTS.md`: pure, framework-free helpers in `features/events`, presentation-only primitives in `@lcc/ui`, no server imports, no contract changes, no chart library.
- All user-visible strings are in `@lcc/i18n` (including `aria-label`s), with a typed `MessageKey` map for the band labels. `packages/ui/AGENTS.md` is kept in sync.
- Helpers are defensive (`null`, `undefined`, non-finite ratings, clamped score rate) and the boundary values (1200/1399/1400/1600/1800) are tested. Typecheck and the 3 helper tests pass.
- Privacy is unchanged: the charts consume rating fields already present on the standings rows and show no names. The Assumed pre-event rating trade-off is documented honestly in the spec.
- CSS uses design tokens only (`--lcc-*` all resolve in `theme.css`), with no hardcoded hex.

## Test coverage

Covered: `ratingBand` boundaries, histogram bucket counting and scatter inclusion rules (rating present, at least 3 games, score-rate computation) in `evening-charts.test.ts`. Not covered: `RatingHistogram` and `StrengthScatter` rendering (zero counts, empty state, same-rating span, a11y output), the `EventsScreen` conditional rendering, and helper edge cases (non-finite values, `points > games` clamp, exact 3-game threshold in isolation). Existing tests and typecheck pass; the spec's `depcruise` claim wasn't independently re-run.
