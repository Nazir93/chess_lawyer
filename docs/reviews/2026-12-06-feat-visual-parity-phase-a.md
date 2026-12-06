# Review, feat/visual-parity-phase-a, 2026-12-06

**Reviewed by**: claude-opus-5.5 (author on Composer)
**Scope**: 20 files, feat/visual-parity-phase-a vs main (commits `23878ca`, `23a3678`)
**Verdict**: Changes requested

## Summary

The branch delivers spec 0057 phases A–F as CSS and markup changes in `packages/ui` and `apps/web`. It adds pill CTAs, 16/9 event covers, segmented tabs, a sticky register dock on S09, a reworked membership card, AppHeader on S07/S17, display-serif type and medal rating rows, and changes one string (`events.organizerLabel`) in i18n. The work is clean and stays inside its scope: no API, contract, cookie or session changes; Bootstrap only gains a class name; no VibeChess brand; no temp files. Typecheck (web, ui) and the web and ui test suites pass. The headline issue is on the restyled S07 card: the QR is not drawn on first load, so the new white QR panel stays empty for about 25 s. That bug predates this branch, but this change makes it more visible. The other findings are about ARIA on the new tablists, the new host copy reading wrong on past events, CSS parity tests that cannot fail, and an AC-1 checklist that ticks phase D without touching S03–S05.

## Major

### 🟠 Membership QR is blank until the first 25 s auto-refresh, `apps/web/src/features/card/MembershipCardScreen.tsx:13-27`

**Problem**: `refresh()` calls `setCard(res.data)` and then checks `canvasRef.current` right away. On first load `card` is `null`, so the `<canvas>` is not mounted yet. It only renders inside `card ? …` at line 54, after React commits the batched update. `canvasRef.current` is still `null` at that point, so `QRCode.toCanvas` is skipped. The QR first appears on the next interval tick (25 s) or when the user taps «Обновить». In dev, StrictMode runs the effect twice, which can hide this. A production build does not.
**Why it matters**: S07 exists to show the door QR (BR07/UC07). With this branch the empty canvas now sits in the new white `.membership-card__qr` panel, so the member sees a blank white box under «Активна». The bug predates this branch, but this change makes it more visible, and the screen is in this diff and was ticked as done in `verify.md` phase D. A second, related gap: when a refresh fails while a card is already shown, `error` is set but never rendered (it only renders when `!card`). The member keeps seeing «Активна» with a QR token that may have expired (TTL around 60 s).
**Suggested fix**: Draw the QR in a `useEffect` keyed on `card?.qrToken` after commit, or use a callback ref, instead of drawing inside `refresh()`. Show a small inline error or stale state when a refresh fails while a card exists. Add a jsdom test asserting that `toCanvas` is called after the first successful fetch. If you want this branch to stay CSS-only, hand the fix to `/debug` before merge.

## Minor

### 🟡 Tablist ARIA is half-applied and mixes in `aria-pressed`, `apps/web/src/features/events/MyEventsScreen.tsx:62-76`, `apps/web/src/features/events/EventsScreen.tsx:478-496`

**Problem**: Both segmented controls now use `role="tablist"` and `role="tab"` with `aria-selected`, but there is no `tabpanel`, no `aria-controls`, no roving `tabindex` and no arrow-key handling. MyEvents also keeps `aria-pressed`, which is not an allowed attribute on `role="tab"` (axe `aria-allowed-attr`). Events keeps `aria-current="page"`, which is redundant here. The CSS selects the active tab through `aria-current` or `aria-pressed` instead of `aria-selected`.
**Why it matters**: Screen readers will announce "tab 1 of 3" and users will expect arrow-key navigation that does not exist. That is worse than the plain toggle buttons it replaced, and automated a11y checks will flag `aria-pressed` on a tab.
**Suggested fix**: Either finish the tabs pattern (tabpanel plus `aria-controls`, roving tabindex, Left/Right keys), or drop `role="tab"` and keep plain buttons with `aria-pressed`. Then point `.tabs button[...]` at the one attribute you keep. The cleanest option is a `SegmentedTabs` primitive in `@lcc/ui`, so the markup is not duplicated in two screens.

### 🟡 New host copy «{{name}} организует» reads wrong on past cards and on the server fallback, `packages/i18n/src/index.ts:538`

**Problem**: The string is in the present tense, but it is now rendered on `EventCardPast` (MyEvents past tab, Events past tab, completed S09). There, «Анна организует» describes an evening that has already happened. Separately, S09 uses `organizerLine(detail)` (`EventsScreen.tsx:87-90`) from `detail.organizers[0].displayName`. The server fills that field with the literal «Организатор» when the profile name is empty (`events.service.ts:857`), which now renders as «Организатор организует». The old «Организатор: {{name}}» worked for any tense.
**Why it matters**: The copy is wrong on every past card, and the empty-name fallback produces an odd sentence. This is user-visible text (AC-4).
**Suggested fix**: Keep a tense-neutral form for past events (for example «Организатор: {{name}}»), or add a second key such as `events.organizerLabelPast`. Have S09 use `detail.hostName`, which the detail DTO already carries and which is picked by the same `pickHostName` as the list. That keeps the list card and detail showing the same person and skips the «Организатор» fallback.

### 🟡 Host label formatting is copy-pasted at five call sites, `apps/web/src/features/home/HomeScreen.tsx:283-287`

**Problem**: `hostName ? t("events.organizerLabel", { name }) : undefined` appears in `HomeScreen.tsx`, `EventsScreen.tsx:435-439` and `:554-558`, and `MyEventsScreen.tsx:97-101` and `:122-126`. A sixth variant, `organizerLine`, sits in `EventsScreen.tsx:87`. The primitive's `hostName` prop now actually carries a formatted label, but its name still suggests a raw name.
**Why it matters**: This breaks the "do not copy rules in two places" convention. The next copy change, such as the past-tense fix above, has to touch six places, and a missed one leaves a raw or double-formatted host line.
**Suggested fix**: Add one helper in `features/events` (for example `hostLine(name, { past })`) and use it everywhere. Alternatively, rename the prop to `hostLabel` so the contract is explicit.

### 🟡 CSS parity tests cannot fail, `packages/ui/src/components-parity.test.ts:12-27`

**Problem**: Patterns like `/\.lcc-btn\s*\{[\s\S]*border-radius:\s*999px/` are greedy across the whole file. They match from the first `.lcc-btn {` to any later `999px`, such as the one in `.lcc-icon-btn` or `.lcc-tab-bar`. The same applies to the `.lcc-tab--active … text-shadow` and `.lcc-row__rating-value … font-display` checks. `.lcc-row--medal\s*\{` only checks that the selector exists.
**Why it matters**: The tests stay green if `.lcc-btn` loses its pill radius or `.lcc-tab--active` regains its fill. They give confidence without actually guarding anything.
**Suggested fix**: Limit each assertion to its own rule block, using `[^}]*` instead of `[\s\S]*`, or parse the stylesheet with `postcss`. Better still, test the behavior that changed: render `RatingRow` with rank 2 and with rank 4 and assert that `lcc-row--medal` is present or absent.

### 🟡 Sticky dock offset is a magic number tied to TabBar height in another package, `apps/web/src/styles.css:648-650`

**Problem**: `bottom: calc(4.75rem + var(--lcc-safe-bottom))` hard-codes the TabBar height. The TabBar is about 69px plus the safe area, from its padding, `min-height: 52px` and border in `packages/ui/src/components.css:535-563`. `.app-shell` padding-bottom `5.75rem` is a second copy of the same assumption.
**Why it matters**: Any later TabBar tweak, or the dense theme where spacing shrinks, silently misaligns the dock: it either floats with a gap or slides under the bar (z-index 20 vs 30). This is how the next parity phase will break it.
**Suggested fix**: Expose a `--lcc-tabbar-height` token from `@lcc/ui` (theme or components CSS) and use it in `.lcc-tab-bar`, `.app-shell` padding and `.event-actions-dock`.

### 🟡 Repeated ad hoc shadows, radii, a font size and a hex instead of tokens, `apps/web/src/styles.css:123`, `:1072`

**Problem**: Five different `box-shadow` recipes (6/22/6%, 4/16/5%, 8/28/8%, 10/28/10%, 12/36/10%) are spread across `.home-card`, `.inbox-item`, `.trainers-mode-card`, `.membership-card`, `.sprint-board` and `.lcc-event-card`. `calc(var(--lcc-radius-xl) + 2px|4px|6px)` repeats as well. `0.6875rem` is used for labels and tab text (`styles.css:112`, `:1040`, `components.css` `.lcc-tab`), which is below the scale's `--lcc-text-xs` (0.75rem). `.membership-card__qr` adds `background: #fff`.
**Why it matters**: AC-2 says to prefer tokens and allow no new ad hoc hex in `apps/web`. Phase F ("polish pass") will need to keep these in sync by hand, and light/dark tuning gets harder.
**Suggested fix**: Add `--lcc-shadow-card` / `--lcc-shadow-raised`, `--lcc-radius-card` and `--lcc-text-2xs` (or reuse `xs`) to `theme.css`, plus a `--lcc-qr-surface` token (white in both themes, which is fine for scanner contrast). Then replace the literals.

### 🟡 AC-1 phase D is ticked although S03–S05 were not touched, `docs/specs/0057-visual-parity-all-screens/verify.md:11`

**Problem**: Phase D covers S01–S05, but only `Bootstrap.tsx` got `shell--auth`. `InviteRedeemScreen.tsx` (S03) and `ApplicationFlow.tsx` (S04/S05) still use a plain `shell`, and S05 still has the legacy text `.icon-btn` for the inbox (`ApplicationFlow.tsx:260`). P01–P04 (`InstallPrompt`, `update-banner`) are also unchanged. The spec's AC-1 also mentions an "Umbrella checklist below" that does not exist in `index.md`.
**Why it matters**: The scope row moves toward done with surfaces still in the old style, and the follow-up gets lost.
**Suggested fix**: Either apply `shell--auth` and AppHeader chrome to S03–S05 and P01–P04, or untick D and list them as remaining in `verify.md`. Add the per-surface checklist that AC-1 refers to.

### 🟡 Behavior changes in screens have no component tests, `apps/web/src/features/events/MyEventsScreen.tsx:138`

**Problem**: This branch changes rendered behavior: list cards now show a prefixed host line, MyEvents dropped its bottom Back button (it now relies on `AppHeader onBack`), the S07 error path gained a header, and S09 actions moved to a dock with the «Действия» label removed. The only new tests are the i18n string check and the CSS regexes above.
**Why it matters**: TESTS is configured. A regression, such as MyEvents losing its only way back if `onBack` is ever dropped from AppHeader, would not be caught.
**Suggested fix**: Add light RTL tests: MyEvents renders the header back button and calls `onBack`; EventCard host text in the list uses the label helper; S07 error state shows a back control.

## Nits

- ⚪ `packages/i18n/src/index.ts:508`, `events.actionsTitle` is now unused after the dock change; remove it or keep it as the dock's `aria-label`.
- ⚪ `packages/ui/src/components.css:598-607`, `.lcc-header` gets `backdrop-filter`, but the header is not `position: sticky`, so the blur never shows; either make it sticky or drop the filter.
- ⚪ `apps/web/src/styles.css:591-595`, `.events-toolbar` uses `justify-content: space-between` with a single child.
- ⚪ `apps/web/src/features/card/CheckinScannerScreen.tsx:130`, reuses the `profile-field` class from another feature; a shared field style belongs in `@lcc/ui`, the same as `home-card` / `home-section-label` now reused in catalog and events.
- ⚪ `apps/web/src/features/home/HomeScreen.tsx:244-380`, nested `<section>` elements are labeled by a `<p>`; use `aria-labelledby` or a heading so the landmarks have names.

## Strengths

- Clean scope discipline. Only CSS, markup and one i18n string changed: no API, contract, cookie, session or service-worker changes, and Bootstrap only gains a class name. Russian copy stays in `packages/i18n`, and no VibeChess strings or assets were added.
- Real UX fixes along the way: S07's error state now has a back control, S17 moves onto the shared `AppHeader`, MyEvents drops the duplicate bottom Back button, `RatingRow` derives the medal state itself (`rank <= 3`), and `.trainers-hub-main` loses the padding that fought `.app-shell` safe-area math.
- The sticky S09 dock is placed correctly. It stays inside `.event-detail`, so it releases before the «Ближайшая встреча» card instead of covering it.

## Test coverage

TESTS = configured (vitest). `@lcc/ui` (16 tests) and `@lcc/web` (99 tests) pass, and `@lcc/web` / `@lcc/ui` typecheck is clean. The i18n run was not executed by the reviewer, but the new assertion matches the dictionary value. New coverage is one i18n assertion block (organizer label, Now copy) and `components-parity.test.ts`, whose regexes cannot fail (see Minor). There are no component tests for the changed screen behavior: host label at the list call sites, MyEvents back path, S07 error header, S09 dock visibility rules. There is also no test for the S07 QR draw path, which is where the Major bug sits.
