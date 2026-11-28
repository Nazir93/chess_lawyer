# Review, feat/mvp-ui-polish, 2026-11-29

**Reviewed by**: claude-opus (author on unknown model)
**Scope**: 12 files (11 modified + untracked `docs/specs/0035-mvp-ui-polish/`), uncommitted on `feat/mvp-ui-polish`
**Verdict**: Changes requested

## Summary

Spec 0035 wires the existing `@lcc/ui` club primitives (EventCard, EventCardPast, StandingsRow, RatingRow, GameRow, Avatar) onto Home S06, Events S08/S09, Rating S12 and the S13 games block. It adds additive props to `RatingRow` / `StandingsRow`, plus delta tone and medal CSS. No API, DB or OpenAPI changes, so AC-6 is respected. The wiring is mostly faithful to the DTOs. Two issues should be fixed before merge. First, a pre-existing app stylesheet rule strips the styling from the new primary CTA inside the events list. Second, the "Записаться" CTA on list and Home cards does not register anyone. It only opens the detail screen, and it also appears on events whose registration is closed. The new score-mapping branch in `MemberRatingBlock` is also untested.

## Major

### 🟠 Primary CTA inside `.event-list` loses its button styling, `apps/web/src/styles.css:144` (triggered by `apps/web/src/features/events/EventsScreen.tsx:243-269`)

**Problem**: `.event-list button { background: transparent; border: 0; padding: 0; color: inherit; display: grid; width: 100% }` has specificity (0,1,1). It beats `.lcc-btn--primary` (0,1,0) and `.lcc-btn`, which matters now that `EventCard` renders `<Button variant="primary">` inside `<ul className="event-list">`. The S08 list CTA therefore renders as plain inherited text, with no fill, no 44px min-height padding and no on-primary color. The new "Открыть" `linkish` button in the same card also becomes a full-width grid block. The old rule was written for the previous bare `<button>` list items.
**Why it matters**: This breaks the visual contract the spec promises ("понятным CTA", Modern Heritage tokens). It is the exact regression the slice exists to fix, and typecheck won't catch it. `/check verify` screenshots would.
**Suggested fix**: Scope the legacy rule so it no longer matches design system buttons, for example `.event-list > li > button` or `.event-list button:not(.lcc-btn)`. Alternatively, drop it if no bare list buttons remain (check Home/MyEvents/Notifications usages first). Re-verify S08 visually.

### 🟠 "Записаться" CTA only navigates and is shown when registration is impossible, `apps/web/src/features/events/EventsScreen.tsx:245-256`, `apps/web/src/features/home/HomeScreen.tsx:270-271`

**Problem**: Both list cards and the Home nextEvent card label the primary CTA `t("actions.register")`, but `onCta` only opens the detail screen. In the list, `past` is computed as `tab === "past" || ev.status === "completed"`. Upcoming items with `registration_closed` are part of `MEMBER_LIST_STATUSES`, and they still show "Записаться". Members who are already registered or waitlisted see "Записаться" too. On Home, `nextEvent` comes from `findNextPublished`, which carries no registration status, so the label can't be correct there either.
**Why it matters**: The primary action lies about what it does. A member who already registered is told to register again. A member looking at a closed event is invited into a flow that will fail. AC-2/AC-1 say the CTA "ведёт в Events detail" / "открывает detail". They do not say it registers.
**Suggested fix**: Use a neutral navigation label for the list and Home CTA (e.g. existing `events.openDetail` or a new `events.more` i18n key), or hide the CTA when `status !== "published"`. Keep the real register Button on S09 only, where `RegistrationActions` knows `myRegistration`. If you keep a register label anywhere, gate it on `status === "published"` at minimum.

### 🟠 Untested game result/score branching lives inline in React, `apps/web/src/features/rating/MemberRatingBlock.tsx:76-89`

**Problem**: The color × result → `1–0 / 0–1 / ½–½` mapping and the self/opponent name swap form a 3-level nested ternary inside the render map. It has no test. `TESTS=configured`, and the same feature already extracted `formatRatingDelta` / `ratingDeltaTone` into `format.ts` with tests. The current mapping is correct (white win 1–0, white loss 0–1, black win 0–1, black loss 1–0), but nothing pins it down.
**Why it matters**: A silent inversion would show members the wrong result for their own games, on a rating surface. Per the root rules, presentation mapping of results belongs outside React and gets tested.
**Suggested fix**: Extract a pure `gameScoreLabel(color, result)` (and optionally `gameSides(color, opponentLabel, selfLabel)`) into `features/rating/format.ts`. Add a 5-case table test (white/black × win/loss, plus draw).

## Minor

### 🟡 Card is not tappable as a whole; the "Открыть" link sits above the title, `apps/web/src/features/events/EventsScreen.tsx:257-265`

**Problem**: AC-2 says "Тап по карточке / CTA открывает detail". Only the small `statusSlot` button and the CTA navigate. `statusSlot` renders before the cover/title (`club.tsx:72`), so "Открыть" appears above the event title. Past cards only have this small link.
**Suggested fix**: Make the title the link, or wrap the card in a single button/anchor and drop the redundant `statusSlot` link. Keep one clear tap target per card.

### 🟡 Home card duplicates the regulation line, `apps/web/src/features/home/HomeScreen.tsx:267-269`

**Problem**: `placeLine={next.venueName ?? next.regulation}` and `hostName={next.regulation}`. When there is no venue, the meta reads "regulation · date · regulation".
**Suggested fix**: Fall back to "—" (as S08 does) or omit the place segment.

### 🟡 Duplicate file URL helper, `apps/web/src/features/events/EventsScreen.tsx:27-31`

**Problem**: `coverFromFileId` re-derives `VITE_API_URL` and hardcodes `/v1/files/:id/content`, duplicating `fileUrl` in `features/rating/api.ts` (and the server-built path pattern). The spec's value sourcing says "existing `fileUrl` / events helper".
**Suggested fix**: Put the helper in `features/events/api.ts` next to `icsUrl` (sharing the module's `API_BASE`). Better still, promote a single `fileContentUrl(id)` into a shared web `lib` used by both features.

### 🟡 Standings lost column semantics and a11y labels, `apps/web/src/features/events/EventsScreen.tsx:142-158`, `packages/ui/src/components/club.tsx:160-162`

**Problem**: The `<table>` with Place/Player/Points/Record headers became a list. Points render as a bare number with no "очки" label. The `standingsPlace/Player/Points/Record` i18n keys are now dead. In `StandingsRow`, `aria-label={String(rank)}` sits on a `<strong>` with no role, which ARIA 1.2 prohibits and most screen readers ignore. Medal rows will be read as "1st place medal" emoji names or nothing, not "место 1".
**Suggested fix**: Give `pointsLabel` an i18n suffix (e.g. `plurals.points`). Replace the `aria-label` with a visually-hidden text span ("Место N") and mark the emoji `aria-hidden`. Remove the now-unused i18n keys or reuse them.

### 🟡 No component-level checks for the spec's critical scenarios, `docs/specs/0035-mvp-ui-polish/index.md:93-102`

**Problem**: The spec lists DOM-level scenarios (EventCard per item, StandingsRow × N with medal, avatar img when avatarUrl present, GameRow × N). The web app has no `*.test.tsx`/RTL setup, so only `ratingDeltaTone` is covered. This is acceptable for a pure UI slice only if `/check verify` explicitly walks each row of that table.
**Suggested fix**: Make sure `verify.md` drives each scenario in the browser with screenshots, or add RTL smoke tests for `StandingsRow` medal and `RatingRow` avatar in `packages/ui`.

## Nits

- ⚪ `apps/web/src/features/rating/format.ts:3`, the `/** Q30 display */` JSDoc now documents `ratingDeltaTone` instead of `formatRatingDelta`. Move the new function below it.
- ⚪ `packages/ui/src/components.css:194`, hex fallback `#b08d57` in components.css. `--lcc-accent` is always defined in `theme.css`, and package rules keep brand hex only there.
- ⚪ `packages/ui/src/components/club.tsx:161`, `medal && rank <= 3` is redundant with the caller's `medal={row.place <= 3}`. Consider deriving medal inside the component from `rank`, or document that the caller owns it.
- ⚪ `apps/web/src/features/rating/MemberRatingBlock.tsx:76`, `t("clubRating.selfShort")` is evaluated per row inside `map`. Hoist it above the loop.
- ⚪ `packages/ui/src/components/club.tsx:233`, GameRow's avatar is always `whiteName`, so it shows "Вы" initials when the member plays white and the opponent otherwise. Inconsistent, though pre-existing in the component.
- ⚪ `apps/web/src/features/home/HomeScreen.tsx:265`, `EventCard` renders an `<article>` with an `<h2>` nested inside the section's `<article>`/`<h2>`. Heading hierarchy is flat; consider a `titleAs` prop later.
- ⚪ `docs/specs/0035-mvp-ui-polish/index.md:3`, status is still "In Progress" while all build plan items are checked.

## Strengths

- Strictly additive UI API: `RatingRow.avatarSrc/deltaTone` and `StandingsRow.pointsLabel/medal` are optional, `rating` became optional without breaking the gallery, and there are no contract, API or DB changes (AC-6 holds).
- `ratingDeltaTone` is a small pure function, extracted and tested, and null-safe. Missing avatars/covers correctly fall back to initials or the empty cover slot instead of inventing data (AC-5 "не выдумывать").
- The S09 detail correctly marks `completed`/`cancelled` as past and keeps the real `RegistrationActions` flow untouched.

## Test coverage

Covered: `ratingDeltaTone` (positive/negative/zero/null) in `format.test.ts`. Not covered: the GameRow score/side mapping (branching, Major above), the list `past` and CTA gating, and the StandingsRow medal rendering. The web app has no component-test harness, so the DOM-level AC scenarios rely entirely on `/check verify`.
