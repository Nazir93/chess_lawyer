# Review, feat/events-s08-s09-parity, 2026-12-01

**Reviewed by**: Claude Sonnet 5.5 (author on Composer)
**Scope**: 10 files (5 code, 5 docs), branch vs feat/home-upcoming-events (1 commit, 038a452)
**Verdict**: Approve with nits

## Summary

Client-only Milestone B for spec 0045. The S08 list gets a header bell, `SkeletonEventCard` loading, a `FilterSheet` type filter and an upcoming status badge. The S09 detail body is regrouped into `home-card` sections, and no-shows get row chrome. The change stays inside `apps/web` plus three i18n keys, with no contract or server drift. Typecheck and the events vitest suite pass locally (5 files, 22 tests). I found no blockers or majors. The minors are style collisions with legacy `.filters` CSS, an "Действия" card that is always rendered, a stale-response race on the list, and thin test coverage of the new UI ACs.

## Minor

### 🟡 Legacy `.filters button` rule overrides the new trigger `Button`, `apps/web/src/styles.css:124-135` and `apps/web/src/features/events/EventsScreen.tsx:459-463`

**Problem**: The filter trigger is a `@lcc/ui` `Button` still wrapped in `div.filters`. `.filters button` (specificity 0,1,1) beats `.lcc-btn` and `.lcc-btn--secondary` (0,1,0). It forces `padding: .35rem .65rem`, `border: 1px solid var(--lcc-border, #ddd)`, `border-radius: .35rem` and `background: transparent`, so the secondary border token and radius are replaced by the old chip look. The `.filters button[aria-pressed="true"]` rule is now dead.
**Why it matters**: This is a visual-parity feature, and the primary new control silently diverges from the design tokens (`--lcc-border-strong`, `--lcc-radius-md`, `--lcc-space-4`).
**Suggested fix**: Drop the `filters` class from this wrapper (or use a new neutral class), and remove the unused `.filters button` and `[aria-pressed]` rules.

### 🟡 "Действия" card always renders, including for completed and cancelled events, `apps/web/src/features/events/EventsScreen.tsx:~380-393` and `:760-785`

**Problem**: `RegistrationActions` falls through to the "Записаться" button for any detail with no `myRegistration`, whatever `detail.status` is. The commit now wraps it in a `home-card` with an "Действия" label. A completed or cancelled event therefore shows a labelled "Actions" card whose only content is a Register button. This predates the change, since the button was already unconditional. The new section chrome makes it prominent and contradicts AC-5 ("empty blocks are not rendered") and the 0043 rule that registration is offered only for published events before cutoff (`showEventRegisterCta`).
**Why it matters**: The user can tap Register on a finished event and get a server error. Server enforcement is the real guard, but the UI is misleading.
**Suggested fix**: Render the actions section only when it has content. For that, gate the register branch (and the card) on `published` / `registration_closed` status, ideally reusing `showEventRegisterCta`. Treat this as a follow-up if it is considered out of scope for client parity.

### 🟡 List fetch has no stale-response guard, `apps/web/src/features/events/EventsScreen.tsx:139-152`

**Problem**: The list effect has no `ignore` flag, unlike the detail effect below it. The sheet makes quick successive filter and tab changes easier. A slow earlier response can overwrite `items` and `loading` for a newer filter, so the list can disagree with the label on the trigger button.
**Why it matters**: The user sees a wrong list under "Фильтр: Блиц", and `loading` flips to false while a newer request is in flight.
**Suggested fix**: Add the same cancellation pattern used in the detail effect, with `ignore` set in the cleanup and checked after the await.

### 🟡 Filter option state not exposed to assistive tech, string built in code, `apps/web/src/features/events/EventsScreen.tsx:459-483`

**Problem**: The previous chips used `aria-pressed`. The sheet options convey the selected value only through `variant` (visual). The trigger label is composed in code as `` `${t("events.filterOpen")}: ${filterLabel(filter)}` ``, with a hard-coded colon and order.
**Why it matters**: There is an a11y regression, and the string concatenation is awkward for the future English dictionary (the AGENTS.md rule says strings live in i18n).
**Suggested fix**: Add `aria-pressed` (or radio semantics) on the options, and use one i18n key with a `{value}` placeholder for the trigger label.

### 🟡 Spec "Critical test scenarios" mostly uncovered, `apps/web/src/features/events/event-list-chrome.test.ts`

**Problem**: Only the pure helper `showUpcomingStatusBadge` is tested. AC-1 (bell wired), AC-2 (skeleton while loading), AC-3 (sheet open, select, close, refetch), AC-5 and AC-6 (section markup) are listed in the spec's scenario table with no test. `verify.md` is entirely unchecked, and the spec status is still "In Progress".
**Why it matters**: The behavioral changes (sheet selection and loading branches) live in `EventsScreen.tsx` and are only checkable by hand.
**Suggested fix**: Add a light RTL test for the list (mock `listEvents`) covering the skeleton, the filter sheet selection and the bell. Run `/check verify` and tick `verify.md`.

### 🟡 Brief empty-state flash on list mount, `apps/web/src/features/events/EventsScreen.tsx:134,138,494-498`

**Problem**: `loading` starts as `false` with `items=[]`. The first paint of the list (and the return from detail with stale items, but a changed filter) renders `EmptyState` ("Нет мероприятий") before the effect sets `loading=true`. The skeleton replacing the old text makes the flash more visible.
**Why it matters**: Minor UX jitter on every entry to S08.
**Suggested fix**: Initialise `loading` to `true` for the list view, or track a `loaded` flag before showing the empty state.

## Nits

- ⚪ `apps/web/src/features/events/event-list-chrome.ts:4`, `EventStatus | string` collapses to `string`; use `EventStatus`.
- ⚪ `apps/web/src/features/events/EventsScreen.tsx:262-270`, the "Площадка" section holds only a map link; the venue name or address is not repeated there, so the label is thin.
- ⚪ `apps/web/src/features/events/EventsScreen.tsx:230`, the detail loading state is still plain `p.muted` text (out of AC-2 scope, but inconsistent with the list).
- ⚪ `apps/web/AGENTS.md` (Events line) still describes "type filters"; `/sync` should mention the sheet and spec 0045.
- ⚪ The `.event-noshow-row` border and font rules duplicate the `StandingsRow` look; fine for now, but a shared row primitive would help later.

## Strengths

- Strictly client-only: no `@lcc/contracts` or server changes, strings added to `@lcc/i18n`, primitives (`FilterSheet`, `SkeletonEventCard`) taken from `@lcc/ui`, and `onBell`/`unreadCount` already wired from `HomeScreen`.
- The list render is now an explicit loading / error / empty / items split, so there are no overlapping states (the old `? :` empty-or-list expression could show the list and the error together).
- Badge logic is extracted into a tiny pure helper with a table-style test, and the past-tab badge behavior is preserved.
- A sheet selection closes the dialog and reuses the existing refetch effect, with no duplicated filter state.
- Conditional sections (map, description, standings, no-shows) are only rendered when the data exists, matching the spec's "empty blocks are not drawn".

## Test coverage

`pnpm --filter @lcc/web typecheck` is clean and `vitest run src/features/events` passes (22 tests). The new test covers only `showUpcomingStatusBadge`, and it is sound for AC-4 (including the `completed` and `published` negatives). The UI branches added in `EventsScreen.tsx` are untested: bell wiring, skeleton loading, `FilterSheet` select-and-close, S09 section wrapping and no-shows markup. There are no component tests for the list or detail screens. Given the TEST_SIGNAL is configured, this is a Minor gap rather than a Major, since the logic is mostly declarative. `depcruise` was not re-run in this review.

## Follow-up (same branch)

Minors addressed: drop `.filters` CSS override; gate actions card + register CTA via `showEventRegisterCta`; list fetch ignore race; `aria-pressed` + `filterTrigger` i18n; loading starts true on list; AGENTS/CHANGELOG sync. Residual: no RTL test for EventsScreen sheet/skeleton.
