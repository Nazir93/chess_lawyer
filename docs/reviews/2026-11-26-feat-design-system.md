# Review: design system (feat/design-system)

**Date**: 2026-11-26
**Reviewer**: claude-opus (cross-model; author on Composer / Cursor Auto)
**Scope**: `packages/ui/**`, `packages/i18n/src/**`, `apps/web/src/**`, `docs/design/design.md`, `packages/config/eslint.base.mjs` (hex rule), against spec 0003 AC-1..AC-10. Working tree (uncommitted, branch `feat/design-system`).
**Verdict**: Changes requested → majors addressed in follow-up (fonts subsets, platform theme hook + themeChanged, typed `t`, BrandMark contrast, stronger tests). Re-review optional.

## Summary

The change lays down the Modern Heritage token set, a `<html>`-level theme bridge, a broad set of presentational shells, the S16 states, a skeleton family, an i18n dictionary with formatters, and a DEV-only `/__gallery`. The structure is sound: tokens are in one CSS file, the theme is on `<html>` (not a wrapper `div`), the components take view-model props, and the gallery is compile-gated. However, several acceptance criteria are not actually met even though the tests pass. The committed "Cyrillic" and "Latin" font files are the wrong subsets, so Russian text and digits render in the fallback font (AC-3). The Telegram theme bridge never runs and does not react to theme changes (AC-4). `t()` is not typed (AC-8). The brand wordmark uses Champagne text on Ivory, which the spec forbids. The tests are too weak to catch any of these. `pnpm test` (ui 10, i18n 5, web 3) and `eslint packages/ui apps/web` are green locally.

## Findings

### Major

#### 1. Committed font subsets are wrong: Russian letters and basic Latin/digits fall back to system fonts (blocker-level for AC-3)

- **Files**: `packages/ui/scripts/sync-fonts.mjs:51-62`, `packages/ui/fonts/*.woff2`, `packages/ui/src/theme.css:3-37`
- **What's wrong**: `pick(files, ["cyrillic", "wght"])` matches the first filename containing `cyrillic`, which is `source-sans-3-cyrillic-ext-wght-normal.woff2`. MD5 of `fonts/source-sans-3-cyrillic.woff2` equals the fontsource **cyrillic-ext** file (10.7 KB vs 18.5 KB for real `cyrillic`). The same applies to `source-serif-4-cyrillic.woff2`, which is identical to `cyrillic-ext-standard`. cyrillic-ext covers U+0460-052F (historic or non-Russian letters), not U+0400-045F. Likewise, `*-latin-ext.woff2` is fontsource's `latin-ext` subset (U+0100-02BA), but `theme.css` assigns it `unicode-range: U+0000-00FF` too, and that file has no glyphs for basic Latin, digits or punctuation. The `*-latin-ext-cyrillic.woff2` files are byte-for-byte duplicates of the cyrillic-ext files and nothing references them.
- **Why it matters**: Nearly every glyph in a Russian-language UI (Cyrillic, digits in ratings and dates, Latin brand name) renders in `system-ui` or `Georgia`. The brand typography silently isn't there, and the test only checks that the files exist.
- **Suggested fix**: In `sync-fonts.mjs`, match exact subset names, e.g. `-cyrillic-wght-normal`, `-latin-wght-normal`, `-latin-ext-wght-normal`, and exclude `-ext` when you want the base subset. Ship `latin`, `latin-ext` and `cyrillic` (plus optionally `cyrillic-ext`) per family with fontsource's own `unicode-range` values. Delete the unused duplicates. Add a test that compares each `@font-face` `src` to an existing file and checks size or hash against the fontsource subset, or that checks for a basic Cyrillic codepoint (e.g. parse the cmap with `fontkit`/`opentype.js`).

#### 2. Telegram theme bridge never runs and is not reactive (AC-4)

- **Files**: `apps/web/src/App.tsx:11-30`, `apps/web/index.html`, `apps/web/src/platform/telegram/theme.ts`
- **What's wrong**:
  - `telegram-web-app.js` (or `@telegram-apps/sdk`) is not loaded anywhere, so `window.Telegram.WebApp` is always undefined. Inside Telegram the app follows `prefers-color-scheme`, not `colorScheme`, and `applyTelegramChrome` never runs.
  - There is no `themeChanged` subscription. AC-4 requires a runtime change without reload, but the effect reads the colour scheme once.
  - Chrome tint (`setHeaderColor`/`setBackgroundColor`/`setBottomBarColor`) is applied once on mount and is not re-applied when the theme flips.
  - Platform detection and the `window.Telegram` casts live in `App.tsx`, which violates "Telegram SDK only in `src/platform/*`". When the SDK script _is_ added, `Telegram.WebApp` also exists in a plain browser, so presence of `Telegram.WebApp` will misroute PWA users to the Telegram path.
  - Setters are called detached (`setHeader?.(…)`), which loses `this`. That's harmless with today's SDK but fragile.
- **Why it matters**: The core Mini App promise of AC-4 is unmet. `/check verify` inside Telegram would fail, while unit tests pass because they only test pure helpers.
- **Suggested fix**: Load the SDK in the platform layer. Expose a `platform/telegram` hook such as `useTelegramTheme()` that subscribes to `themeChanged`, returns `colorScheme`, and re-applies chrome after `data-theme` is written (read `--lcc-bg` in an effect keyed on theme). Detect Telegram by non-empty `initData` or `platform !== "unknown"` inside `platform/`. Have `App.tsx` consume a single `usePlatformTheme()` from `platform/`. Add a jsdom test where a fake `WebApp.onEvent("themeChanged")` flips `document.documentElement.dataset.theme`.

#### 3. `t()` is not typed (AC-8)

- **File**: `packages/i18n/src/index.ts:102,123`
- **What's wrong**: `export type MessageKey = string` and `t(key: string, …)`. A typo such as `t("nav.hom")` compiles and renders the raw key at runtime (`return key`).
- **Why it matters**: AC-8 explicitly requires a typed `t`. Typecheck is the main safety net for every future screen, and missing or renamed keys will ship unnoticed. This becomes harder to retrofit with every new call site.
- **Suggested fix**: Derive `MessageKey` as a dotted-path union of string leaves of `typeof ru`. Model plural keys as their base (`plurals.seats`) with a required `count` param. Type `params` per key if feasible, at minimum `count` for plurals. Add a `// @ts-expect-error` test for an unknown key.

#### 4. Champagne text on Ivory in `BrandMark` violates the AA invariant

- **Files**: `packages/ui/src/components.css:330-350` (`.lcc-brand__mark`, `.lcc-brand__meta` use `--lcc-accent`), `packages/ui/src/components/club.tsx:7-30`
- **What's wrong**: In light theme `--lcc-accent` is Champagne `#C6A66D` on Ivory `#F4F0E8`, which measures **2.04:1**. `.lcc-brand__meta` is 0.75rem text, so it needs 4.5:1. The crown icon needs 3:1. The spec states "Champagne is **never** body text on Ivory (fails AA)", and the BrandMark is on the app's very first screen (`App.tsx`).
- **Why it matters**: It breaks an explicit spec invariant and WCAG AA on the most visible brand element, and the contrast suite didn't catch it.
- **Suggested fix**: In light theme use `--lcc-primary` (Emerald) or `--lcc-fg` for meta text and the mark. Keep Champagne for dark theme, or as a decorative border/rule only. Add the pair to the contrast suite as an expected failure guard (accent/bg < 4.5 ⇒ never used for text).

#### 5. Tests don't guard what they claim (tests are configured; this is the safety net)

- **Files**: `packages/ui/src/contrast.test.ts:46-59`, `packages/ui/src/timer-bar.test.ts:9-13`, `packages/i18n/src/index.test.ts:10-14,27-30`, `packages/ui/src/contrast.test.ts:32-38`
- **What's wrong**:
  - The contrast test hard-codes hex literals instead of reading `theme.css`, so token drift goes undetected. It also omits the pairs the token table claims are AA: success, warning and danger on bg; each semantic on its `-subtle`; muted on `neutral-subtle`; fg and muted on dark `--lcc-surface`; border-strong on surface. One of these already fails (see Minor 1).
  - `timer-bar.test.ts` never renders `TimerBar`. The second case asserts that a 2020 date is in the past.
  - The plural test uses `toContain("мест")`, which also matches "места", so the `few` and `many` forms aren't distinguished. Use `toBe("5 мест")`, `toBe("2 места")`, and include 21, 22, 25, 11.
  - `formatDateTime` only asserts `length > 4`, so the time zone isn't verified. Assert that `"2026-12-12T16:00:00Z"` contains `19:00`.
  - The font test only checks file existence (and only the Sans OFL), which is why Major 1 passed.
  - Spec plan step 8 calls for a "theme html attr" test, and `applyThemeRoot`/`ThemeRoot` have none (including density removal).
- **Why it matters**: The spec's "Critical test scenarios" are reported as done, but most would pass on broken code.
- **Suggested fix**: Parse `theme.css` (light, dark and `:root:not([data-theme])` blocks) into a token map and run a declared pair list from `design.md` against both themes. Render `TimerBar` with `@testing-library/react` (past → `timer.expired`, future → `02:05`). Use exact plural assertions. Add a jsdom test for `applyThemeRoot` that checks `data-theme`, adding and removing `data-density`, and that a Radix portal under `body` resolves `--lcc-bg` from `html`.

### Minor

1. **Dark `--lcc-border-strong` on `--lcc-surface` is 2.94:1** (`packages/ui/src/theme.css:150-153`). Inputs have `background: var(--lcc-surface)` (`components.css:70-81`). Inside cards and the FilterSheet (also surface), the border is the only boundary, and it falls below the 3:1 non-text minimum. The Switch off-track has the same problem in dark. Lighten dark border-strong slightly (e.g. `#738F86`) and add the pair to the suite.

2. **Tailwind v4 isn't wired, and the documented import doesn't match reality** (`packages/ui/src/theme.css:180-199`, `apps/web/src/main.tsx:4-6`, `docs/design/design.md:43-48`). No app depends on `tailwindcss` or `@tailwindcss/vite`, so `@theme` and `@custom-variant` reach the browser as unknown at-rules. `design.md` documents `@import theme.css` + `@source`, but `web` actually needs `import "@lcc/ui/components.css"` too, and the snippet doesn't mention it. `apps/admin` imports only `tokens.css` and never sets `data-density="compact"` or a ThemeRoot. Either add Tailwind to web and admin as AC-2 describes, or record an `Assumed` deviation. Document `components.css` in the import snippet.

3. **`design.md` doesn't meet AC-1** (`docs/design/design.md`). It lacks the hex values for brand and semantic tokens, the subtle and on-accent values, the type scale in rem, the full safe-area formula (only "`max(env, tg insets)`"), the badge status map (only a link to the spec), and the touch/compact rule. The contrast pair list is 5 rows and doesn't include semantics. Copy the canonical token table, status map and formula from spec 0003 so `design.md` stands on its own, as AC-1 requires.

4. **Component inventory gaps vs AC-5** (`packages/ui/src/index.ts`, `components/primitives.tsx:57-78`). There is no `Checkbox`. `Select` is native only, while the spec wants Radix Select on fine pointers. There is no lucide wrapper (stroke 1.5, `currentColor`), so call sites repeat `size={20} strokeWidth={1.5}`. Add these items or mark them deferred in the spec.

5. **Hard-coded English strings inside `@lcc/ui`** (`primitives.tsx:135-140` Spinner `"Loading"` and literal `…`; `club.tsx:279` `aria-label="Main"`; `club.tsx:315` `aria-label="Notifications"`). This violates "strings only in `packages/i18n`". The Spinner also has no visual spinner. Move these to `t("a11y.*")` and render a real indicator.

6. **Wrong CTA copy on S16 states** (`components/states.tsx:53,63`). Both `SessionEndedState` and `UpdateRequiredState` label their action `actions.confirm` ("Подтвердить"). Add `actions.signIn` ("Войти") and `actions.update` ("Обновить").

7. **`EmptyState` can't be reused** (`components/states.tsx:26-28`, `i18n/src/index.ts:33`). It takes no props and its body is notification-specific ("Здесь появятся уведомления…"), so every other list will need a fork. Accept optional `title`/`body`/`action` props with the current text as the default, or make the body generic.

8. **Accessibility gaps in primitives**:
   - Switch hit area is 48×28 (`components.css:419-428`), below the 44px touch target required by AC-7.
   - The active `TabBar` button has no `aria-current="page"` (`club.tsx:281-288`).
   - `Avatar` puts `aria-label` on a role-less `span` (`primitives.tsx:112`), which assistive tech ignores.
   - The `TextField`/`TextArea`/`Select` hint isn't linked via `aria-describedby`.
   - Skeleton containers are `aria-hidden` with no `aria-busy` or `role="status"` alternative, so screen-reader users get silence while content loads.

9. **`TimerBar` renders `NaN:NaN` on an invalid `expiresAt`** (`club.tsx:254-262`). `new Date("bad").getTime()` is `NaN`, `NaN <= 0` is false, and `formatDuration(NaN)` gives `"NaN:NaN"`. Treat a non-finite remaining value as expired, or make `formatDuration` guard with `Number.isFinite`.

10. **Hex ESLint rule is narrow** (`packages/config/eslint.base.mjs:48-58`). It only covers `apps/*/src/features/**` and `apps/web/src/dev/**`, so `App.tsx`, `platform/**` and admin non-feature files are exempt. The anchored regex also misses hex inside composite strings and template literals (`"1px solid #fff"`, `` `${x} #142b25` ``). Widen the scope to `apps/*/src/**/*.tsx` and use an unanchored `/#[0-9a-fA-F]{3,8}\b/` on `Literal` and `TemplateElement`.

11. **Plural handling is brittle** (`i18n/src/index.ts:115-132`). Russian `other` (fractional counts) is mapped to `many` ("1,5 мест" instead of "1,5 места"). A new `Intl.PluralRules` is built on every call. Plural resolution only works under the `plurals.` namespace. Cache one `PluralRules`, add `_other`, and allow plural forms under any key (e.g. `{ one, few, many, other }` objects).

### Nit

- `packages/ui/src/components/club.tsx:7-30`: `BrandMark` inlines its own SVG copy instead of using `brand/crown.svg`, so there are two sources of truth. It also renders an `<h1>`, which produces duplicate h1s next to `AppHeader` (visible in the gallery).
- `club.tsx:240,311,319`, `overlays.tsx:63`: inline `gap: 8`, `width: 44` and `marginTop: 16` bypass spacing tokens, so compact density won't apply. Use classes with `--lcc-space-*`.
- `components.css:111-115`: `lcc-badge--neutral` and `--muted` are identical. Either differentiate them (e.g. neutral uses `--lcc-fg`) or drop one tone.
- `status-tone.ts:31`: `statusTone(domain: string, status: string)` is stringly typed. A typed `domain → status union` map would catch typos, and a `statusLabel()` helper could pair it with `t('status.…')`.
- `theme.css:189`: `--color-lcc-border` maps to `--lcc-border-strong`, which will confuse Tailwind users. Expose both names.
- `i18n/src/index.ts:23-26,97-98`: `dialog.cancel`/`confirm` duplicate `actions.*`. The top-level `appName`/`scaffold` keys break the key-naming scheme. `brand.meta` "Est. 2027" is worth confirming with the customer.
- `theme-root.tsx:13-17`: there's no cleanup, and two mounted `ThemeRoot`s (App + Gallery) race on `<html>`. Document that only one may be mounted.
- `contrast.test.ts:43`: the reduced-motion regex would match `animation: none` anywhere after `.lcc-skeleton`, not specifically inside the media block.
- `primitives.tsx:128`: `AvatarStack` keys by `name`, so duplicate names collide. Accept an `id`.
- `components.css:366`: the sheet uses `max-height: 80vh`. Prefer `dvh` or Telegram's stable viewport height in Mini App.
- `apps/web/src/dev/GalleryPage.tsx:82,85`: the literals "Confirm"/"Filter" sit next to Russian inline labels. That's dev-only, but it would be cleaner to use `gallery.*` keys.
- `apps/web/src/dev/fixtures.ts:13`: `deltaLabel` is hand-typed (`"+12"`, `"−4"`) instead of using `formatDelta`, which doesn't model the intended flow.

## Strengths

- The theme lives on `<html>` via a fragment-returning `ThemeRoot`, so Radix portals inherit tokens correctly. FOUC is handled in CSS with the correct specificity ordering.
- The token set matches the spec table value for value, compact density is an explicit list, and the safe-area composite formula is implemented as specified.
- Components are cleanly presentational with view-model props. `TimerBar` takes `expiresAt` and `now` rather than reading the clock or BR values.
- The gallery is gated by `import.meta.env.DEV` with a lazy import, and fixtures use fictional names.
- Reduced motion disables both the shimmer and the switch transition.

## Test coverage

A runner is configured (Vitest in ui, i18n and web), and all 18 tests pass. Coverage exists for pure helpers: `statusTone`, `initials`, `readTelegramColorScheme`, `applyTelegramChrome`, and `formatDuration`/`formatDelta`. The new logic with no meaningful test is `ThemeRoot`/`applyThemeRoot`, the TimerBar component, font subset correctness, contrast of semantic and subtle pairs read from the real CSS, the Telegram `themeChanged` path, exact plural forms, and the Moscow time zone. See Major 5 for specifics.
