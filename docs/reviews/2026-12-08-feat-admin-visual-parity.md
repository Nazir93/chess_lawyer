# Review, feat/admin-visual-parity, 2026-12-08

**Reviewed by**: Claude Opus 5.5 (author on Composer)
**Scope**: 26 files, branch vs main (merge base `8dda438`)
**Verdict**: Blocked

## Summary

The branch moves the admin panel (A01–A11) onto `@lcc/ui` theme, fonts, and components. It replaces the global `button`/`input` rules with scoped admin classes, turns the A06 rating and free-play options into `Switch` toggle cards, and adds a CSS grep test and i18n key tests. The direction is right: token-only colours, Montserrat and Source Serif 4 are bundled, Cormorant, Segoe and the hard-coded hex values are gone, and no API or RBAC surface is touched.

Four problems stand out:

- `pnpm typecheck` now fails for `@lcc/admin`, so CI is red, even though `verify.md` says "typecheck exit 0".
- The new scoped button selectors are more specific than `@lcc/ui`, so they silently override every `Button` variant and the `Switch`.
- Removing the global `button` rule leaves about 20 raw buttons with browser-default styling and no disabled state.
- The A10 and A11 active-tab highlight never matches.

## Blockers

### 🔴 Admin typecheck fails (CI red), `apps/admin/src/styles-parity.test.ts:1`

**Problem**: The new test imports `node:fs`, `node:path` and `node:url`. `apps/admin/tsconfig.json` includes all of `src` and sets `types: ["vite/client"]`, and `@lcc/admin` has no `@types/node`. `pnpm --filter @lcc/admin typecheck` exits 2 with `TS2307: Cannot find module 'node:fs'` (and the same for `node:path` and `node:url`). CI runs `pnpm typecheck`, so the quality job fails. `verify.md` (the "Commands" gate) claims "typecheck exit 0", which is not true on HEAD.
**Why it matters**: AC-5 requires `pnpm --filter @lcc/admin typecheck` to pass. The branch cannot merge with CI red, and the verify note is a false gate record.
**Suggested fix**: Either load the stylesheet with Vite's raw import (`./styles.css?raw` is already typed by `vite/client`), or add `@types/node` as a devDependency and a test-only tsconfig or `types` entry. Re-run `pnpm typecheck` from the root and correct the `verify.md` note.

## Major

### 🟠 Scoped admin button rules override `@lcc/ui` `Button` variants and `Switch`, `apps/admin/src/styles.css:307-335`

**Problem**: `.admin-filters button`, `.admin-form-row button`, `.stack > button` and `.stack button[type="button"|"submit"]` have specificity 0,1,1 or 0,2,1. `.admin-filters button:not([aria-pressed="true"]):not([aria-current="true"])` has 0,3,1. All of these beat `.lcc-btn--primary`, `--secondary`, `--ghost` and `.lcc-switch`, which are 0,1,0. As a result, most `variant` props added in this branch have no effect:

- **Primary buttons turn transparent.** Inside `.admin-filters`, the primary CTAs render transparent: check-in submit (`EventsPage.tsx:419`), "Сохранить партии" and "Опубликовать" (`ResultsPage.tsx:333`, `:359`).
- **Secondary and ghost buttons turn filled primary.** Inside `.admin-form-row` and `.stack`:
  - Secondary "Обновить" (`RatingPage.tsx:79`) renders filled primary.
  - Secondary "Импорт" renders filled primary.
  - Ghost "Удалить" in each `results-game-row` renders filled primary.
- **The A06 `Switch` controls break.** They are `<button type="button" class="lcc-switch">` inside the `.stack events-create` form, so they pick up the pill primary background, padding, border and `min-height` (`EventsPage.tsx:293-315`). When the switch is on, its `::before` track is also `--lcc-primary`, so the track disappears into the background. Only the thumb position shows the state.
- **`Button` loses its own sizing.** These rules also override `.lcc-btn` `min-height: 48px` and padding.

**Why it matters**: The feature exists to adopt the primitives (AC-2), but the cascade undoes them. Visual hierarchy between "Опубликовать" and "Проверить" is lost. The rated/unrated toggle on the tournament create form is hard to read, and that setting drives the rating protocol.
**Suggested fix**: Limit the scoped rules to raw buttons with `:not(.lcc-btn):not(.lcc-switch)`, or wrap them in `:where(...)` so their specificity drops to zero and the primitives win. Better still, convert the remaining raw buttons to `Button` and delete the selector list. Add a test assertion (or a verify step) that a `Switch` inside `.stack` keeps its `.lcc-switch` background.

### 🟠 Removing the global `button` and `button:disabled` rules leaves many raw buttons unstyled and hides disabled state

**Problem**: The old global `button {…}` and `button:disabled { opacity: .45 }` rules were deleted. The new scoped list misses many raw buttons, which now render as browser-default grey buttons (and stay that way in dark theme):

- Applications: back (`ApplicationsPage.tsx:95`), table "Открыть" (`:210`), load more (`:220`).
- Members: back (`MembersPage.tsx:98`), suspend, terminate and restore (`:132-163`), CSV export (`:178`), load more (`:216`).
- Invites: issue (`InvitesPage.tsx:102`), the three copy buttons (`:114`, `:121`, `:129`), revoke (`:178`).
- Leads: back (`LeadsPage.tsx:80`), list items (`:158`), load more (`:166`).
- Venues: archive (`VenuesPage.tsx:135`).

No scoped rule (except `.admin-nav`) has a `:disabled` style, and `@lcc/ui` `.lcc-btn` has none either. Disabled buttons therefore look enabled. Examples are approve and reject on A03 (disabled until a reason is typed), invite issue while busy, the members `busy` actions, the A06 "Сохранить" button with no venues, and rating recalculate.
**Why it matters**: This is a visual regression on A03, A04, A05 and A12, which `verify.md` G2 reports as done. On A03 the regression lands on exactly the surface the spec says must stay usable on a phone. Staff tap "Одобрить", nothing happens, and nothing tells them why.
**Suggested fix**: Convert these to `Button` (secondary or ghost for back, copy and load-more; primary for issue and approve). Alternatively, restore a low-specificity `:where(button)` base plus `:where(button):disabled`. Add a disabled style for `.lcc-btn:disabled` in `@lcc/ui` if it is meant to be shared.

## Minor

### 🟡 A10 and A11 active tab is never highlighted, `apps/admin/src/styles.css:326`

**Problem**: The tabs in `ContentPage.tsx:191` and `AuditSettingsPage.tsx:127` set `aria-current="page"`. The new rules only match `aria-current="true"`, so the `:not(...)` rule makes every tab transparent and the active one looks the same as the rest.
**Suggested fix**: Match `[aria-current]` or `[aria-current="page"]`.

### 🟡 Theme is read once at load and does not follow system changes, `apps/admin/src/main.tsx:9-15`

**Problem**: `prefersDark` is computed once at module scope and passed to `ThemeRoot`, which now writes a fixed `data-theme`. Before this change the page had no `data-theme`, so the `prefers-color-scheme` media query in `theme.css` followed the OS live. Now a system theme switch needs a reload. `apps/web/src/platform/pwa/theme.ts` already subscribes to the media query.
**Suggested fix**: Use a small hook that listens to `matchMedia(...).addEventListener("change")`, or don't set `data-theme` at all and let the CSS fallback handle it.

### 🟡 Admin input rules will override `@lcc/ui` fields too, `apps/admin/src/styles.css:382-396`

**Problem**: `.admin-panel input`, `select` and `textarea` (and the `.stack` and `.admin-form-row` variants) have specificity 0,1,1, which beats `.lcc-input`, `.lcc-select` and `.lcc-textarea` at 0,1,0. Any `TextField` placed in a page later will get the underline style instead of the primitive's. The rules also hit `type="checkbox"` and `type="file"` inputs (`VenuesPage.tsx:86`, `:115`; the checkbox in `ContentPage.tsx:216`).
**Suggested fix**: Exclude primitives and non-text inputs, for example with `:where(...) input:not(.lcc-input):not([type="checkbox"]):not([type="file"])`.

### 🟡 `verify.md` ticks G3 and G4 although the authenticated screens were not checked, `docs/specs/0058-admin-visual-parity/verify.md:9-14`

**Problem**: G3 and G4 are marked `[x]`. The uncommitted change to `docs/scope/stage2.md` admits that the A06, A07 and results authenticated UI "still need Telegram session". The two Major cascade bugs above would have been visible on any rendered A06, A08 or A09 screen.
**Suggested fix**: Untick G2, G3 and G4 until they are checked in a real session (local seed plus admin session) and record what was seen.

### 🟡 Tests check that strings exist, not how the page renders, `apps/admin/src/styles-parity.test.ts`

**Problem**: The test greps `styles.css` for property strings. It would pass with every regression above in place. The A06 change from a select to a switch (`on` sends `ratingPolicy: "unrated"`) is branching UI logic with no test.
**Suggested fix**: Add a cascade test that checks specificity, or a computed-style check in jsdom or a browser, for a `Button` inside `.admin-filters` and `.stack`. Add a component test that the A06 switch produces the right `ratingPolicy` in the create payload.

### 🟡 A06 consent note claims consent that nothing records, `packages/i18n/src/index.ts:424`

**Problem**: "Создавая мероприятие, вы соглашаетесь с политикой обработки персональных данных клуба." The screen map does call for a consent line at the bottom of A06 ("согласие ПДн внизу"). But for staff it reads as a legal acceptance that is never stored in `consents` (versioned, per ТЗ). There is also no link to the policy.
**Suggested fix**: Confirm the wording with the product owner. Prefer a neutral note (for example, that participant data is processed under the club policy) with a link, rather than an implied acceptance.

## Nits

- ⚪ `apps/admin/src/styles.css:471`: `.row-actions { justify-content: flex-start }` does nothing on the Audit and Content `row-actions` divs, which are not flex containers.
- ⚪ `packages/i18n/src/index.ts:429-430`: `admin.eventsRatingPolicy` and `admin.eventsRated` are now unused after the select became a switch.
- ⚪ `apps/admin/src/features/events/EventsPage.tsx:409`: `.admin-panel` is nested inside `.admin-panel` (check-in section), which gives a card inside a card with a doubled border and shadow. The same thing happens with `.backup-codes.admin-auth__panel`.
- ⚪ `apps/admin/src/features/auth/AdminGate.tsx:153`, `:198`: the label key is `admin.codePlaceholder` ("Код"). It works, but the key name now misdescribes its use; consider `admin.codeLabel`.
- ⚪ Working tree: `docs/scope/stage2.md` has uncommitted edits ("Test it" ticked) that are not on the branch.

## Strengths

- Clean token migration: every hard-coded hex and the Cormorant and Segoe font stacks are gone, the error, warning and success colours now come from theme variables, and fonts come from `@lcc/ui/theme.css` (the build bundles Cyrillic subsets of Montserrat and Source Serif 4).
- The A06 restructure follows the screen map (toggle cards with hints, section eyebrows) without adding fee, arena or out-of-scope formats. There are no API or RBAC changes, and all new copy lives in `@lcc/i18n`.
- `ResultsPage` drops its inline `style={{…}}` blocks in favour of a named `results-game-row` class with a mobile column stack.

## Test coverage

The admin package gained a Vitest runner with a grep-style CSS test (2 tests), and the i18n tests cover the 6 new A06 keys. Both pass. The CSS test only proves that selectors and properties exist in the file. It cannot catch the specificity conflicts or the unstyled buttons described above, and it breaks `tsc`. There is no coverage for the A06 switch-to-`ratingPolicy` mapping or for disabled and active-tab visual state. Prettier passes on the changed sources, and `vite build` succeeds.
