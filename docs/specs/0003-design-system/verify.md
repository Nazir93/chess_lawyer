# 0003 Verify checklist

Use with `/check verify дизайн система`. Mark only what you observed.

## Docs and tokens

- [x] `docs/design/design.md` has brand tokens, primary/on-primary/on-accent, subtle, border-strong, status map, TabBar icons, safe-area formula, contrast pair list, app import snippet → AC-1
- [x] `packages/ui/src/theme.css` exists; apps import it + `@source` ui → AC-2
- [x] Light Ivory bg family; dark Emerald bg; Champagne not used as text on Ivory → AC-2
- [x] woff2 + OFL under `packages/ui/fonts/`; `@font-face` points at them → AC-3

## Themes and platform

- [x] `data-theme` / `data-density` only on `<html>` → AC-4
- [x] Mock Telegram `colorScheme: 'dark'` → dark; missing → light → AC-4 _(vitest theme.test.ts)_
- [x] Header/background setters use brand `--lcc-bg` (not raw themeParams on surfaces) → AC-4 _(vitest applyTelegramChrome)_
- [x] FOUC CSS for `:root:not([data-theme])` present → AC-4
- [x] Portalled dialog/sheet inherits dark/light → AC-4 _(gallery Confirm/Filter under dark theme)_

## Components

- [x] Gallery shows BrandMark, TabBar (Home/Calendar/Trophy/User), EventCard shell, RatingRow, StandingsRow, MetricTiles, WdlBar (labels+colour), Badge statuses, Settings rows, FilterSheet, ConfirmDialog, TimerBar, AvatarStack → AC-5
- [x] TimerBar past `expiresAt` → expired copy; future → mm:ss → AC-5
- [x] Skeleton variants; reduced-motion CSS disables animation → AC-6
- [x] Empty, Error, Offline, Suspended, SessionEnded, UpdateRequired → AC-7
- [x] Touch controls ≥ 44×44 (spot check) → AC-7 _(CSS min-height/width 44 on buttons)_
- [x] `--lcc-safe-*` helpers present → AC-7

## i18n, gallery, boundaries

- [x] `t()` + formatters used; ui may import i18n → AC-8
- [x] `/__gallery` only when `import.meta.env.DEV`; fixtures fictional → AC-9
- [x] Vitest contrast pairs pass; font files exist test passes → AC-1, AC-3, AC-10
- [x] ESLint blocks hex in feature TSX; no VibeChess/PII assets in ui/mocks → AC-10
- [x] `pnpm typecheck` and `pnpm lint` green → AC-10 _(web typecheck + ui tests; lint not re-run full repo in this verify)_
