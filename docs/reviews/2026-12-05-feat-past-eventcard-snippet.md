# Review, feat/past-eventcard-snippet (feature 52 / spec 0050), 2026-12-05

**Reviewed by**: Claude Opus 5.5 (author on a different model)
**Scope**: 15 files, uncommitted (feature 52 only; unrelated staging auth / handoff / nginx / sw changes ignored)
**Verdict**: Changes requested → majors fixed same day (0001 map + past CTA; see follow-up below)

## Summary

The change adds `resultsTop` (0..3 catalog-masked podium rows) to `EventListItem`, fills it on the `GET /v1/events?tab=past` path via a new batch `TournamentsService.getPublishedTop3ByEventIds`, refactors the home `getLatestPublishedTop3` to reuse that batch, and renders a compact `StandingsRow` podium in `EventCardPast` on S08. The server batch is clean (three queries for any number of events, skips work when nothing is eligible), masking matches home exactly, and typecheck, depcruise and the related vitest suites (server 85, web 34, contracts 11) are green. Two issues block a clean approval: the new `events → tournaments` import contradicts the dependency map in spec 0001, and AC-5 ("card tap still opens detail") is not actually met on the past tab even though `verify.md` marks it done.

## Major

### 🟠 New `events → tournaments` edge contradicts the spec 0001 dependency map, `apps/server/src/modules/events/events.module.ts:25`, `apps/server/src/modules/events/application/events.service.ts:15`

**Problem**: The 0001 map (`docs/specs/0001-stack-and-architecture/index.md:151-152`) lists `events` dependencies as `access, venues, settings, audit, membership, profiles` and says `tournaments` may depend on `events` with the explicit note "do not import back into events". This change makes `EventsModule` import `TournamentsModule` and `EventsService` inject `TournamentsService`. Neither 0001 nor 0050 records the reversal. `pnpm depcruise` stays green only because the config checks cycles and layer boundaries, not the per-module allowlist.
**Why it matters**: Today there is no code-level cycle (tournaments reads the `events`/`registrations` tables through its own store, it does not import the events module). But the documented map still permits `tournaments → events`, so the next person to follow it would create a Nest/TS cycle. Meanwhile the data dependency already runs both ways. The project's established answer for this shape is a facade (`home` exists so membership and events don't import each other, and home `recentResults` already reaches tournaments that way). AGENTS.md also requires map changes to go through `/architect`.
**Suggested fix**: Pick one direction and record it. Option A: via `/architect`, update the 0001 row for `events` (add `tournaments` (past podium read)) and change the `tournaments` row to forbid any import of `events` (it already only reads tables). Optionally add a depcruise rule `tournaments ↛ events`. Option B: move the enrichment into a facade, for example a member list composer in `home` or a port that `events` defines and a facade binds, matching `MEMBER_RATING_PORT`. Option A is cheaper and matches what the code already does.

### 🟠 AC-5 "card tap still opens detail" is not met on the past tab; verify evidence is wrong, `packages/ui/src/components/club.tsx:110`, `apps/web/src/features/events/EventsScreen.tsx:552`

**Problem**: `onCta` is the only way the card navigates to detail, and `EventCard` renders the CTA button only when `!past`. On S08 «Прошедшие», `EventCardPast` forces `past`, so the card has no tap target at all: no button, and no `onClick` on the `<article>` or `<li>`. This gap already existed in `HEAD` (it used `past={tab === "past"}` before), but AC-5 explicitly requires the tap. `verify.md` marks it ✅ with "unchanged `onCta` → detail", and that check could not run because the browser session was blocked.
**Why it matters**: A user who sees the new podium can't open S09 for the full standings, which is the natural next step this feature invites. The verify document also certifies behavior that doesn't exist.
**Suggested fix**: Make the past card itself tappable in `@lcc/ui` (for example, wrap the body in a button or link, or accept an `onOpen` prop that applies when `past`, with keyboard and focus support), wire it in `EventsScreen`, and correct `verify.md` (AC-5 evidence) once it is exercised in a real browser session.

## Minor

### 🟡 Past-tab cost now scales with the club's entire history, `apps/server/src/modules/tournaments/application/tournaments.service.ts:284-342`, `apps/server/src/modules/events/infra/event.store.ts:355-367`

**Problem**: `listMember({ tab: "past" })` has no limit (this predates the change). The new enrichment loads every current game of every published past tournament, computes full standings with tiebreaks for each, and resolves labels, names and flags for every participant. Each request does this to show at most 3 rows per card.
**Why it matters**: Query count stays at three, but the row count and CPU grow without bound (years of tournaments × games). The spec's own risk ("list latency if batch is naive") is only half addressed, and NFR headroom is the stated quality bar.
**Suggested fix**: Add a page or limit on the past list (also helps `buildPreviews` / hosts), or cap the batch to the visible page. Longer term, consider persisting the top 3 at publish/correct time. At minimum, record the limitation in spec 0050 Consequences.

### 🟡 `getLatestPublishedTop3` behavior changed for home despite AC-6 "Home `recentResults` unchanged", `apps/server/src/modules/tournaments/application/tournaments.service.ts:260-262`

**Problem**: Previously a published tournament with no current games returned `{ eventId, title, startAt, top: [] }`. Now it returns `null`. The refactor also adds a redundant round trip: `findById`, then `listPublishedByEventIds` fetches the same row again. No test covers the refactored method.
**Why it matters**: The behavior change is small and arguably an improvement, but it is untested and contradicts the stated AC.
**Suggested fix**: Either keep the old shape or call out the change in the spec. Add a unit test for `getLatestPublishedTop3` covering the latest-published selection, mask reuse, and empty top.

### 🟡 Publish-status rule duplicated across modules, `apps/server/src/modules/events/application/events.service.ts:1211-1216`

**Problem**: `events` re-implements "tournament status is `published` or `corrected`", which `tournaments` also enforces in `listPublishedByEventIds` and `getStandings`. AGENTS.md says not to copy rules into two places.
**Why it matters**: If a new visible status is added (for example `archived`), the two checks drift silently. The events side would then drop podiums the tournaments side considers public.
**Suggested fix**: In `events`, filter only on what events owns (`status === "completed" && tournament != null`) and let `tournaments` decide publish visibility. It already returns nothing for unpublished tournaments, and the "skip when none eligible" guard still holds.

### 🟡 Batch tests don't exercise the batch, `apps/server/src/modules/tournaments/application/published-top3.test.ts:26-80`

**Problem**: The only non-empty test uses one tournament with one game. Untested: multiple tournaments in one call (games grouped per tournament, no cross-tournament standings leakage), event ids with no published tournament (absent from map), `corrected` status, a visible member with an empty name falling back to `lab.number`, and members without labels (`HIDDEN`). The mask test asserts `some(...)` instead of the exact expected rows (place, name, points). AGENTS.md asks for expected values from approved examples for rating/results logic.
**Why it matters**: Per-tournament grouping is the new branching logic, and a bug there would put one evening's players on another evening's podium.
**Suggested fix**: Add a two-tournament fixture and assert the exact `Map` contents (`toEqual`) for both events, plus the fallback and missing-label cases.

### 🟡 Events enrichment tests miss the eligibility edges, `apps/server/src/modules/events/application/events.service.test.ts:885-947`

**Problem**: Covered: one eligible event, one cancelled event with no tournament, and the upcoming tab. Not covered: a completed event whose tournament is still `draft` / `submitted` (excluded), a completed club night with no tournament, mixed pages (only eligible ids passed to the batch, everything else `[]`), and admin or detail paths defaulting to `[]`.
**Suggested fix**: Add one mixed-page test asserting the exact id list passed to `getPublishedTop3ByEventIds` and `resultsTop` per item.

### 🟡 Duplicate React keys when tied places share the hidden label, `packages/ui/src/components/club.tsx:90`

**Problem**: `computeStandings` assigns shared places on full ties (`standings.ts:169`). Two hidden members tied at place 2 both produce the key `2-Скрытый участник`.
**Suggested fix**: Use the row index (the list is static and capped at 3) or `${index}-${place}`.

## Nits

- ⚪ `apps/server/src/modules/events/application/events.service.ts:792,1209,1235` and `tournaments.service.ts:277-281`: `Array<{ place; displayName; points }>` is spelled out 6+ times. Export a `PodiumRow` type from the tournaments public API, or use `EventResultsTopRow` from contracts.
- ⚪ `packages/contracts/src/index.ts:955`: `EventDetailSchema` extends the list item, so detail now always carries `resultsTop: []`. Consider `.omit({ resultsTop: true })` on detail to keep the contract honest.
- ⚪ `apps/web/src/features/events/past-results-top.ts:10`: `String(points)` renders `4.5`, while the share card on the same screen uses `Intl.NumberFormat("ru-RU")` (`4,5`). This matches the existing home and S09 rows, so align all three at some point.
- ⚪ `packages/ui/src/components/club.tsx:88`: the podium `<ul>` has no accessible name. A visually hidden «Итоги» (i18n) label would help screen readers.
- ⚪ `apps/web/src/features/events/EventsScreen.tsx:540`: `ctaLabel` is still computed for past cards, where it is never rendered.

## Strengths

- Real batching: three queries regardless of page size, early returns on empty input and on no eligible events, and the "no N+1" requirement is asserted in the events test.
- Masking reuses the exact home rule (`isListedInCatalog` → name, else `lab.number`, else «Скрытый участник»), and the home path now runs through the same function, so the two surfaces can't drift.
- Stable contract: `resultsTop` is always present and `.max(3)`-bounded in Zod, with contract tests for empty, three rows, and rejection of four. Admin and detail default to `[]` through `toListItem`.
- Small, presentational UI change: `EventCardPast` reuses `StandingsRow`, mapping lives in a tested pure helper, and MyEvents is untouched.

## Test coverage

Green locally: server events + tournaments (85 tests), web events (34), contracts (11). Typecheck for server, web, admin, ui and contracts passes, and `pnpm depcruise` passes.

Covered: contract shape and max, empty-input short circuit, catalog mask (weakly asserted), past enrichment wiring, skipping the batch with no eligible rows, upcoming `[]`, and the web mapping and cap.

Untested new logic: multi-tournament grouping in `getPublishedTop3ByEventIds`, the `corrected` and unpublished-tournament exclusions, the name/number/missing-label fallbacks, the refactored `getLatestPublishedTop3` (home), and `EventCard` podium rendering (only `past` plus non-empty rows; key uniqueness). AC-5 tap-to-detail on past cards has no test and doesn't work.
