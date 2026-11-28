# 0003. Дизайн система Modern Heritage и UI основа

**Date**: 2026-11-26
**Status**: Accepted

## Summary

Одна визуальная система Modern Heritage для Mini App, PWA и админки: токены цвета и типографики, светлая и тёмная темы, Radix примитивы и библиотека компонентов в `packages/ui`, строки в `packages/i18n`. Источники: ТЗ §10, карта экранов, референсы VibeChess только как композиция, бренд карта клуба как якорь названия и тона. Полные экраны S\* в этой фиче не собираем; здесь кирпичи, скелетоны и системные состояния, на которых стоят следующие срезы.

## Requirements

**User stories**:

- Как разработчик экрана, я хочу готовые токены, темы и компоненты в `@lcc/ui`, чтобы не выдумывать цвета и состояния в каждом приложении.
- Как член клуба, я хочу светлую или тёмную тему (Telegram в Mini App, система в PWA) и понятные состояния загрузки, ошибки, пустоты и офлайна.
- Как дизайнер продукта, я хочу `docs/design/design.md` с палитрой, шрифтами, отступами и правилами контраста AA, чтобы визуал не расползался.

**Acceptance criteria**:

- **AC-1**: `docs/design/design.md` описывает направление Modern Heritage, brand tokens (Emerald `#142B25`, Champagne `#C6A66D`, Ivory `#F4F0E8`, Graphite `#252A2B`), primary/on-primary/on-accent, semantic + subtle, border-strong, шкалу отступов (default и compact), радиусов, типографику rem, правила тем, safe area formula, TabBar icons, badge status map; documents AA pairs checked by Vitest.
- **AC-2**: `packages/ui/src/theme.css` holds CSS variables, `@font-face`, Tailwind v4 `@theme`, `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));` and documents the 3-line app import (`theme.css` + `@source` for ui). Light default Ivory; dark Emerald/Graphite + Champagne accent (not black/yellow).
- **AC-3**: Source Sans 3 and Source Serif 4 variable woff2 (Latin + Cyrillic) committed under `packages/ui/fonts/` with OFL licence files; `font-display: swap`; rem type scale; fallbacks only as CSS `font-family` stack, fonts themselves are required in repo.
- **AC-4**: Theme bridge sets `data-theme` and `data-density` only on `document.documentElement` (`<html>`). Mini App: Telegram `colorScheme` + `themeChanged`; also `setHeaderColor` / `setBackgroundColor` / bottom bar to resolved `--lcc-bg` (ignore `themeParams` for brand surfaces). PWA/admin: `prefers-color-scheme`. CSS FOUC: `:root:not([data-theme])` follows `@media (prefers-color-scheme: dark)`, else light. Runtime change without reload.
- **AC-5**: `@lcc/ui` exports Radix-based primitives and screen-map components listed below as presentational view-model props (typed shells; apps map API later), plus BrandMark from `packages/ui/src/brand/crown.svg`.
- **AC-6**: Skeleton family mandatory; shimmer on theme tokens; `prefers-reduced-motion: reduce` disables animation (static placeholder). Asserted via CSS text or browser test, not jsdom computed style alone.
- **AC-7**: S16 states: loading (skeleton), empty, error, offline, membership suspended, session ended, update required. Touch ≥ 44×44 CSS px (compact: keep 44 on touch pointers; 32 allowed for fine pointer). Safe area via `--lcc-safe-*` composite. Offline detection lives in platform hook (`navigator.onLine` + events), not inside presentational Offline UI.
- **AC-8**: Typed `t(key, params?)` in `@lcc/i18n` with `Intl.PluralRules('ru')`; formatters module (`formatDateTime`, `formatDelta`, `formatDuration`) using `ru-RU` and time zone `Europe/Moscow`, `signDisplay: 'exceptZero'` for Δ. `@lcc/ui` may import `@lcc/i18n` for built-in chrome strings (aria, dialog defaults, state copy); depcruise allows `ui → i18n`.
- **AC-9**: DEV gallery at `/__gallery`, gated by `import.meta.env.DEV` with lazy import (stripped from production bundle); fixtures in `apps/web/src/dev/fixtures`; theme toggle for AC-4 checks. No Storybook.
- **AC-10**: Apps consume only `@lcc/ui` / `@lcc/i18n` for UI; ESLint restricts hex literals in app/feature TSX; no VibeChess faces/brand in mocks; Vitest contrast ratios for declared token pairs; typecheck and lint green.

## Decision

**Chosen option**: Один пакет `@lcc/ui` (токены + Radix примитивы + клубные typed shells) плюс `docs/design/design.md`; `data-theme` на `<html>`; источники: ТЗ §10 + screen-map + бренд карта + референсы только для композиции; шрифты Source Sans 3 / Source Serif 4 локально; скелетоны first class; DEV `/__gallery` без Storybook; админка `data-density="compact"`.

**Implementation skills**: `telegram-miniapps` (`.agents/skills/telegram-miniapps/`) · `tdd` (`.agents/skills/tdd/`)

## Feature design

### Design sources

| Источник                                       | Роль                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| ТЗ §10                                         | Палитра, темы, a11y, навигация, компоненты must have                      |
| `docs/design/brand/lawyer-chess-club-card.jpg` | Название, тон Private Intellectual Society, Emerald/Champagne/Ivory якорь |
| `docs/design/references/` + `screen-map.md`    | Композиция и инвентарь; чужой бренд и лица не копируем                    |
| Спека 0001                                     | Tailwind v4, Radix, `packages/ui`, `packages/i18n`                        |

Визуал ещё уточняется: имена токенов канон; пиксельная полировка в срезах 1+.

### Tokens (canonical)

| Token                  | Light              | Dark                | Notes                                                               |
| ---------------------- | ------------------ | ------------------- | ------------------------------------------------------------------- |
| `--lcc-emerald`        | `#142B25`          | same                | Brand green                                                         |
| `--lcc-champagne`      | `#C6A66D`          | same                | Accent border / decorative; **never** body text on Ivory (fails AA) |
| `--lcc-ivory`          | `#F4F0E8`          | same                | Light page family                                                   |
| `--lcc-graphite`       | `#252A2B`          | same                | Light `--lcc-fg`; dark secondary surface / chrome (not page bg)     |
| `--lcc-bg`             | Ivory `#F4F0E8`    | Emerald `#142B25`   | Page background                                                     |
| `--lcc-fg`             | Graphite           | Ivory               | Primary text                                                        |
| `--lcc-surface`        | `#FFFCF7`          | `#243D36`           | Cards/sheets (dark raised vs bg for separation)                     |
| `--lcc-muted`          | `#5C6366`          | `#A8B0B2`           | Secondary text AA on bg                                             |
| `--lcc-border`         | `#D9D2C5`          | `#2F453D`           | Decorative dividers only                                            |
| `--lcc-border-strong`  | `#8A8275`          | `#6B857C`           | Inputs/controls (≥ 3:1 non-text vs bg)                              |
| `--lcc-primary`        | Emerald `#142B25`  | Champagne `#C6A66D` | Filled primary button bg                                            |
| `--lcc-on-primary`     | Ivory `#F4F0E8`    | Graphite `#252A2B`  | Text/icon on primary                                                |
| `--lcc-accent`         | Champagne          | Champagne           | Outline/secondary accent                                            |
| `--lcc-on-accent`      | Graphite `#252A2B` | Graphite `#252A2B`  | Text on solid Champagne fill if used                                |
| `--lcc-success`        | `#1F6B4A`          | `#5CB88A`           | AA on bg                                                            |
| `--lcc-warning`        | `#8A6420`          | `#D4B06A`           | AA on bg                                                            |
| `--lcc-danger`         | `#A33B3B`          | `#E07A7A`           | AA on bg                                                            |
| `--lcc-success-subtle` | `#E3F0EA`          | `#1E3D32`           | Badge/chip bg                                                       |
| `--lcc-warning-subtle` | `#F5EBD8`          | `#3D3420`           | Badge/chip bg                                                       |
| `--lcc-danger-subtle`  | `#F5E4E4`          | `#3D2424`           | Badge/chip bg                                                       |
| `--lcc-neutral-subtle` | `#EBE6DC`          | `#2A3A35`           | Neutral badge bg                                                    |
| `--lcc-focus`          | `#2A5A8C`          | `#7EB6E8`           | Focus ring                                                          |

**Spacing default (px):** `4 8 12 16 24 32 48`.  
**Spacing compact (`data-density="compact"`):** `4 6 10 12 20 28 40` (explicit list; no ×0.85 fractions).  
**Radius:** `sm=4`, `md=8` (buttons), `lg=12` (cards), `xl=16` (sheet top).  
**Safe area:**

```text
--lcc-safe-top: max(env(safe-area-inset-top, 0px), calc(var(--tg-safe-area-inset-top, 0px) + var(--tg-content-safe-area-inset-top, 0px)));
```

Same pattern for right/bottom/left.

### Typography

| Role       | Family                           | Files                               | Use                       |
| ---------- | -------------------------------- | ----------------------------------- | ------------------------- |
| UI         | Source Sans 3 variable           | `fonts/source-sans-3*.woff2` + OFL  | Body, labels, nav, tables |
| Display    | Source Serif 4 variable          | `fonts/source-serif-4*.woff2` + OFL | Titles, brand blocks      |
| Brand mark | `brand/crown.svg` + UI font meta | redrawn from brand card             | Splash / about            |

Type scale in rem (root 16px; respects user font size): `xs 0.75`, `sm 0.875`, `base 1`, `lg 1.125`, `xl 1.25`, `2xl 1.5`, `3xl 1.875`.

### Theme bridge

| Surface         | Source of truth                | Mechanism                                                                                                                                    |
| --------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Mini App        | `colorScheme` + `themeChanged` | Platform calls `useThemeRoot` / effect that writes `document.documentElement.dataset.theme`; missing `colorScheme` → light                   |
| Mini App chrome | brand `--lcc-bg`               | `setHeaderColor`, `setBackgroundColor`, bottom bar color from computed `--lcc-bg`; do **not** map Telegram `themeParams` onto brand surfaces |
| PWA / Admin     | `prefers-color-scheme`         | Same `<html data-theme>`; admin also `data-density="compact"`                                                                                |
| FOUC            | CSS only                       | `:root:not([data-theme]) { … }` + `@media (prefers-color-scheme: dark)`                                                                      |
| Manual override | Deferred                       | Member settings later                                                                                                                        |

`ThemeRoot` is a hook/effect provider that syncs props → `<html>`, **not** a wrapper `div` (Radix portals mount under `body` and must inherit theme from `html`).

### Badge status map (TZ §3.3)

| Domain                 | Status values                                                                              | Tone token                                                     | i18n key prefix         |
| ---------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ----------------------- |
| `events.status`        | `draft`, `published`, `registration_closed`, `completed`, `cancelled`                      | neutral / success / warning / neutral / danger                 | `status.event.*`        |
| `registrations.status` | `registered`, `waitlisted`, `offered`, `offer_expired`, `cancelled`, `attended`, `no_show` | success / warning / warning / muted / muted / success / danger | `status.registration.*` |
| `memberships.status`   | `active`, `suspended`, `terminated`                                                        | success / warning / danger                                     | `status.membership.*`   |
| `applications.status`  | `draft`, `submitted`, `needs_info`, `approved`, `rejected`, `withdrawn`                    | neutral / warning / warning / success / danger / muted         | `status.application.*`  |
| `tournaments.status`   | `draft`, `submitted`, `published`, `corrected`                                             | neutral / warning / success / warning                          | `status.tournament.*`   |

Badge uses subtle bg + corresponding fg semantic (or muted). Labels only via `t('status.…')`.

### Component inventory (AC-5 / AC-6 / AC-7)

| Component                                                                                                | Notes                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BrandMark`                                                                                              | `crown.svg` redrawn from brand card + optional wordmark via `t('brand.*')`                                                                                                                                  |
| `Button`, `IconButton`                                                                                   | Primary: `bg=--lcc-primary` `color=--lcc-on-primary`; never Champagne text on Ivory                                                                                                                         |
| `TextField`, `TextArea`, `Checkbox`, `Switch`                                                            | Label + hint; border-strong; 44px hit                                                                                                                                                                       |
| `Select`                                                                                                 | Native `<select>` on coarse pointer / touch; Radix Select on fine pointer desktop                                                                                                                           |
| `Badge`                                                                                                  | Status map above                                                                                                                                                                                            |
| `Avatar`, `AvatarStack`                                                                                  | Initials from display name prop                                                                                                                                                                             |
| `EventCard`, `EventCardPast`                                                                             | View-model props (title, placeLine, dateLine, coverUrl?, host, spotsLabel, ctaLabel, avatars[]); apps format dates via i18n formatters before pass                                                          |
| `RatingRow`, `StandingsRow`                                                                              | View-model: rank, name, rating, deltaLabel / wdlLabel                                                                                                                                                       |
| `MetricTiles`, `WdlBar`                                                                                  | W=`success`+label, D=`muted`+label, L=`danger`+label (never colour alone)                                                                                                                                   |
| `GameRow`                                                                                                | View-model two players, color, result, deltaLabel                                                                                                                                                           |
| `SettingsRow`, `SettingsSwitchRow`                                                                       | Chevron / switch                                                                                                                                                                                            |
| `PhotoUpload`                                                                                            | Preview + remove                                                                                                                                                                                            |
| `FilterSheet`                                                                                            | Radix **Dialog** styled as bottom sheet when viewport `< 640px`; centered dialog ≥ 640px. No Radix Drawer; `vaul` not introduced                                                                            |
| `ConfirmDialog`                                                                                          | Radix Dialog; default actions `t('dialog.cancel')` / `t('dialog.confirm')`                                                                                                                                  |
| `TabBar`                                                                                                 | Icons: `Home`, `Calendar`, `Trophy`, `User` (lucide); labels `t('nav.*')`                                                                                                                                   |
| `AppHeader`                                                                                              | Back / title / bell                                                                                                                                                                                         |
| `TimerBar`                                                                                               | Props: `expiresAt: string` (ISO), `now: number` (ms from app clock); displays `formatDuration(expiresAt - now)`; at ≤0 shows `t('timer.expired')`; offer length from BR/`settings` never computed inside ui |
| `Skeleton*`                                                                                              | Card, row, metrics, table row                                                                                                                                                                               |
| `EmptyState`, `ErrorState`, `OfflineState`, `SuspendedState`, `SessionEndedState`, `UpdateRequiredState` | S16 full set; copy via i18n                                                                                                                                                                                 |
| `Spinner`                                                                                                | Inline when skeleton unfit                                                                                                                                                                                  |

Club cards are **typed shells** in this feature (layout + tokens + props). Data wiring thickens in event/rating slices.

### Tailwind / package wiring

Single file `packages/ui/src/theme.css`: variables, fonts, `@theme`, dark variant, skeleton keyframes, safe-area helpers.  
Each app:

```css
@import "@lcc/ui/theme.css";
@source "../../packages/ui/src";
```

(Exact relative `@source` path per app; documented in `design.md` and `packages/ui` README.)

### i18n and formatters

- `t(key, params?)` typed against dictionary; plurals via `Intl.PluralRules('ru')`.
- `formatDateTime(iso, opts?)` → `ru-RU`, `timeZone: 'Europe/Moscow'`.
- `formatDelta(n)` → `signDisplay: 'exceptZero'` (true minus `−` via locale).
- `formatDuration(ms)` → `mm:ss` for TimerBar.
- Key naming: `brand.*`, `nav.*`, `actions.*`, `status.<domain>.*`, `states.*`, `dialog.*`, `timer.*`.

### UI API surface

| Export                                                 | Inputs                         | Behavior                                         |
| ------------------------------------------------------ | ------------------------------ | ------------------------------------------------ |
| `@lcc/ui/theme.css` (and `tokens.css` re-export alias) | —                              | Vars, fonts, theme                               |
| `useThemeRoot` / `ThemeRoot`                           | `theme`, `density?`            | Writes `data-theme` / `data-density` on `<html>` |
| Components above                                       | view-model props + `className` | Presentational                                   |
| Lucide wrappers                                        | icon component                 | stroke 1.5, `currentColor`                       |

### Value sourcing

| Action / display                   | Value                         | Source                                                       |
| ---------------------------------- | ----------------------------- | ------------------------------------------------------------ |
| Page bg / fg / primary button      | colors                        | Token table → `theme.css` + `data-theme` on `<html>`         |
| Mini App theme                     | light/dark                    | Telegram `colorScheme` via platform; missing → light         |
| PWA/admin theme                    | light/dark                    | `prefers-color-scheme`; FOUC CSS fallback                    |
| Telegram chrome tint               | header/bg colors              | Computed `--lcc-bg` via Bot API setters                      |
| Brand / nav / states / dialog copy | strings                       | `@lcc/i18n` `t()`                                            |
| Badge label + tone                 | status → label + subtle token | Status map table in this spec                                |
| Dates on cards                     | formatted string              | App calls `formatDateTime` then passes string prop           |
| Rating Δ / WDL                     | formatted + colour+label      | `formatDelta` / numbers + WdlBar token map                   |
| Timer remaining                    | `mm:ss` or expired copy       | `expiresAt` + `now` props; `formatDuration`                  |
| Avatar fallback                    | initials                      | Derived from `name` prop                                     |
| Safe area                          | inset px                      | `--lcc-safe-*` formula above                                 |
| Reduced motion                     | shimmer on/off                | `prefers-reduced-motion` in CSS                              |
| Offline boolean                    | online/offline                | Platform `useOnlineStatus` → feeds `OfflineState`            |
| Gallery fixtures                   | fictional people only         | `apps/web/src/dev/fixtures`                                  |
| Crown graphic                      | SVG paths                     | Redrawn into `packages/ui/src/brand/crown.svg`               |
| TabBar icons                       | four lucide names             | `Home`, `Calendar`, `Trophy`, `User`                         |
| Contrast pass/fail                 | ratios                        | Vitest over declared pair list in `design.md` / test fixture |

### Key invariants

- No hex in app feature TSX (ESLint); brand hex only inside `packages/ui` theme sources.
- No user-facing string literals; `t()` / formatters.
- Touch targets ≥ 44×44 CSS px on touch; compact may use 32×32 only for fine pointer.
- Text/icon contrast ≥ WCAG AA; control borders use `--lcc-border-strong` (≥ 3:1).
- Champagne is not body text on light backgrounds.
- Theme attributes only on `<html>`.
- Reference screenshots: composition only; no VibeChess logo/palette/PII in assets/mocks.
- Full product screens out of scope for feature 4.

### Security model

- `@lcc/ui` holds no secrets, no API calls, no PII storage.
- Avatars/covers are URL props from apps/`files` later.
- `/__gallery` compile-stripped outside DEV.

### Configuration required

- None new. Fonts packaged; no CDN font CSS in production.

### Critical test scenarios

- Happy path: gallery `/__gallery` theme toggle flips `document.documentElement.dataset.theme`; shows BrandMark, EventCard shell, skeletons, all S16 states, verifies **AC-2**, **AC-5**, **AC-6**, **AC-7**, **AC-9**
- Fonts: woff2 files exist under `packages/ui/fonts/` and `@font-face` references them (file presence test; no “fallback only” pass), verifies **AC-3**
- Reduced motion: CSS under `@media (prefers-reduced-motion: reduce)` sets skeleton animation to `none` (parse CSS or browser), verifies **AC-6**
- Theme bridge: mock `colorScheme: 'dark'` → `data-theme=dark` on `<html>`; portals inherit, verifies **AC-4**
- i18n: `t('nav.home')` and plural sample resolve from `ru` dict, verifies **AC-8**
- Contrast: Vitest computes ratios for listed pairs (fg/bg, on-primary/primary, border-strong/bg, muted/bg), verifies **AC-1**, **AC-10**
- TimerBar: `expiresAt` in past → expired label; future → `mm:ss`, verifies **AC-5**
- Boundary: fixtures contain no strings copied from reference PII; no VibeChess asset imports, verifies **AC-10**

## Standard definition

**Canonical pattern**:

```tsx
import "@lcc/ui/theme.css";
import { ThemeRoot, Button, EventCard } from "@lcc/ui";
import { t } from "@lcc/i18n";

export function Shell({ theme }: { theme: "light" | "dark" }) {
  return (
    <ThemeRoot theme={theme}>
      <Button variant="primary">{t("actions.register")}</Button>
      <EventCard title="…" dateLine="…" /* view-model from feature */ />
    </ThemeRoot>
  );
}
```

`ThemeRoot` implementation writes to `document.documentElement`, children optional fragment.

**Replaces**:

- Ad hoc hex in feature TSX
- Copying VibeChess colors, logo, or type
- Inline Russian strings
- Spinners without skeleton variants on list/card surfaces
- Per-app duplicate button/card implementations
- Theme wrapper `div` that breaks portalled dialogs

**Enforcement**:

- ESLint no hex in `apps/*/src/features/**` and similar; depcruise `ui → i18n` allowed; apps → `@lcc/ui` / `@lcc/i18n`
- Vitest contrast pairs; gallery for `/check verify`
- Review against `design.md`

**Rollout**:

- Replace stub `tokens.css` in this feature; all new UI follows immediately

**Exceptions**:

- `apps/site` may use `theme.css` + limited HTML without full React set
- Marketing art under `docs/design/brand/` not in runtime unless needed

## Build plan

Tracer Bullet: tokens/theme → ThemeRoot on `<html>` → one shell card + skeleton → gallery, then thicken inventory.

1. [x] Author `docs/design/design.md` (tokens, status map, icons, safe area, contrast pair list, import snippet), verifies **AC-1**
2. [x] `packages/ui/src/theme.css` + fonts/OFL + spacing/radius/density + border-strong/primary/on-* + subtle tokens; alias `tokens.css`, verifies **AC-2**, **AC-3**
3. [x] `useThemeRoot`/`ThemeRoot` on `<html>` + FOUC CSS; platform stubs (telegram colorScheme + header/bg setters; pwa media; `useOnlineStatus`), verifies **AC-4**, **AC-7**
4. [x] i18n `t` + PluralRules + formatters + brand/nav/status/states/dialog/timer keys; depcruise ui→i18n, verifies **AC-8**
5. [x] Primitives: Button (on-primary), Badge (status map), Avatar(Stack), BrandMark/crown.svg, form controls, Select strategy, TabBar (four icons), AppHeader, verifies **AC-5**, **AC-7**
6. [x] Typed shells: EventCard(s), RatingRow, StandingsRow, MetricTiles, WdlBar, GameRow, Settings rows, PhotoUpload, FilterSheet (Dialog sheet `<640px`), ConfirmDialog, TimerBar(`expiresAt`,`now`), verifies **AC-5**
7. [x] Skeleton family + all S16 state components + reduced-motion CSS, verifies **AC-6**, **AC-7**
8. [x] `/__gallery` DEV lazy route + fixtures + Vitest (contrast, fonts presence, theme html attr, timer, i18n) + ESLint hex rule + lint/typecheck, verifies **AC-9**, **AC-10**

## Consequences

**Positive**:

- One look and a11y baseline for every later screen
- Theme/portals/skeletons/i18n settled before auth slice
- Cross-check gaps closed so `/develop` does not invent AA, TimerBar, or Tailwind wiring

**Negative / tradeoffs**:

- Upfront UI volume before slice 1
- Club shells may get prop tweaks when contracts arrive (expected)
- No Storybook

**Neutral**:

- Compact density is an attribute
- Lucide dependency; crown is custom SVG
- Hex lint covers TSX; theme CSS remains the only brand hex home (no stylelint unless added later)

## Follow-up

- [ ] Manual theme override in member settings (after profile feature)
- [ ] Figma sync if customer supplies file (Q18)
- [ ] Pixel pass on screens without references during their features
- [ ] Optional stylelint `color-no-hex` outside `theme.css` if hex leaks into CSS modules
- [ ] `/sync`: `packages/ui/AGENTS.md` after build

## Rationale

Reasoning and options: see [rationale.md](./rationale.md). Cross-check closures (primary/on-primary, status map, i18n `t`, formatters, TimerBar props, theme on `<html>`, FOUC, Telegram chrome, `theme.css`, fonts, compact scale, safe area, full S16, gallery path, view-models, WDL a11y, Dialog sheet, crown/TabBar icons, border-strong, dark surface, Vitest contrast) applied 2026-11-26.
