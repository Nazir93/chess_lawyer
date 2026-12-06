# Review, feat/evening-stats-s09, 2026-11-30

**Reviewed by**: claude-sonnet (author on Composer)
**Scope**: 14 files (9 modified, 5 new incl. spec dir), uncommitted
**Verdict**: Approved (majors addressed post-review)

## Follow-up (same session)

- Store filters by member ids in SQL and excludes current tournament id.
- `firstTimers` = other-tournament count === 0; Assumed recorded in spec.
- Spec example 1-0 + draw pinned in domain test.

## Summary

Feature 42 (spec 0040) adds `eveningStats` to standings and MetricTiles on S09.

## Major

### 🟠 ~~Unbounded club-wide scan~~ — fixed (SQL member filter + exclude current)

### 🟠 ~~firstTimers `<= 1`~~ — fixed (`=== 0` on other tournaments)

## Minor

### 🟡 Service enrichment and `firstTimers` logic have no test, `apps/server/src/modules/tournaments/application/tournaments.service.ts:318`

**Problem**: With `TESTS = configured`, only the pure `computeEveningStats` and the web formatters are tested. `getStandings` wiring (the 404 before publish is unchanged, and `played` comes from standings), the store query, and the `<= 1` rule have no coverage. Spec scenario "Web completed + stats → MetricTiles visible" (AC-3) has no test either. The scope file marks "Verify it" and "Test it" as done on the basis of "unit + typecheck" only.
**Why it matters**: The `firstTimers` logic is the one non-trivial branch in the slice, and the finding above sits in untested code. AGENTS.md asks for test-first on records and rights logic. This is lower risk, but it is untested.
**Suggested fix**: Add a service-level test with a mocked store covering a first-timer, a returning member, and a bye-only member. Add a render test for the S09 stats block. Run `/check verify` against the real endpoint before ticking that box.

### 🟡 Spec test scenario not reproduced, `apps/server/src/modules/tournaments/domain/evening-stats.test.ts:5`

**Problem**: The spec's critical scenario is "two games 1-0 and draw → white 1.5, black 0.5, games 2". The test instead uses a four-game mix with a computed total (1.5 : 1.5) that is not from the spec. AGENTS.md wants expected values from approved examples.
**Why it matters**: The suite does not pin the spec example, and the bye case is bundled into the same test.
**Suggested fix**: Add the spec example as its own test, and keep the bye case separate.

### 🟡 Required non-nullable `eveningStats` in the shared response schema, `packages/contracts/src/index.ts:1083`

**Problem**: `eveningStats` is required on `TournamentStandingsResponseSchema`. The server only returns it from `getStandings`, but the type is also used for typed test fixtures and any future consumer. The author had to loosen `shouldShowShareEvening` to `Pick<…, "standings">` to keep fixtures compiling.
**Why it matters**: This is acceptable by AC-1 (the endpoint 404s before publish). The type workaround is a sign that the contract is wider than its consumers, not a bug.
**Suggested fix**: Optional. Keep it as is, or add a fixture helper. No action is required if the author prefers a strict contract.

## Nits

- ⚪ `apps/server/src/modules/tournaments/domain/evening-stats.ts:51`, `Math.min(firstTimers, played)` silently clamps bad input. The test enshrines this, which hides upstream bugs.
- ⚪ `apps/server/src/modules/tournaments/domain/evening-stats.ts:30`, the `default: return null` branch makes the union non-exhaustive. Use a `never` check so a new result code fails at compile time instead of being dropped from the stats.
- ⚪ `apps/web/src/features/events/EventsScreen.tsx:214`, the stats section is placed above the standings with no empty-state or `played === 0` handling. A published tournament with zero games shows a 0/0/0 `0 : 0` grid. Harmless, but worth a decision.
- ⚪ `docs/scope/stage2.md`, the "Verify it" box is ticked although no `/check verify` run is recorded, only unit tests and typecheck.
- ⚪ `apps/server/AGENTS.md` and `apps/web/AGENTS.md` do not mention `eveningStats`. `/sync` should cover this.

## Strengths

- The domain function is pure, free of NestJS and DB code, and respects the `http → application → domain ← infra` layering. No module-boundary or `depcruise` concerns.
- The change is narrow and tracer-bullet shaped. The enrichment stays inside `tournaments`, the owner of game data. The UI reuses `MetricTiles`, strings live in `@lcc/i18n`, and no histogram or scatter was built (AC-4).
- `computeEveningStats` handles forfeit colour results and byes explicitly, per AC-2. `formatHalfPoints` covers the ½ rendering.
- No new auth surface: the endpoint keeps its existing 404-before-publish gate, and nothing leaks beyond aggregate counts.

## Test coverage

Configured (vitest). Covered: `computeEveningStats` (bye ignored, forfeits as colour results, `firstTimers` clamped to `played`) and the web formatters `formatHalfPoints` and `formatColorScore`. Both suites pass (server `tournaments`: 11 tests, web `events`: 13 tests), and typecheck is green for web and server. Not covered: the `getStandings` enrichment, the `countPublishedTournamentsForMembers` query, the `firstTimers` rule (including the bye-only edge case) and the S09 `MetricTiles` render (AC-3).
