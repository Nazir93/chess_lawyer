# Lawyer Chess Club · Design system

**Character:** Modern Heritage / Private Intellectual Society. Calm club room, not a neon chess app. Emerald, Champagne, Ivory, Graphite. No state heraldry.

**Build mandate:** Use only tokens from `@lcc/ui` (`theme.css`). No ad hoc hex in features. Strings via `@lcc/i18n` `t()`. Touch targets ≥ 44×44 CSS px on touch. Skeletons for list/card loading. Theme on `<html data-theme>`.

**Sources:** ТЗ §10 · [brand card](./brand/lawyer-chess-club-card.jpg) · [screen-map](./screen-map.md) · [spec 0003](../specs/0003-design-system/index.md). VibeChess references = composition only.

## Tokens

Canonical values live in `packages/ui/src/theme.css`. Names:

| Token                                                            | Role                                          |
| ---------------------------------------------------------------- | --------------------------------------------- |
| `--lcc-bg` / `--lcc-fg` / `--lcc-surface`                        | Page, text, cards                             |
| `--lcc-primary` / `--lcc-on-primary`                             | Filled primary button                         |
| `--lcc-accent` / `--lcc-on-accent`                               | Accent; Champagne never as body text on Ivory |
| `--lcc-border` / `--lcc-border-strong`                           | Dividers vs controls (≥3:1)                   |
| `--lcc-success` / `--lcc-warning` / `--lcc-danger` (+ `-subtle`) | Semantics / badges                            |
| `--lcc-safe-top` …                                               | `max(env, tg insets)`                         |

**Spacing default:** 4 8 12 16 24 32 48  
**Spacing compact:** 4 6 10 12 20 28 40  
**Radius:** sm 4 · md 8 · lg 12 · xl 16

**Type:** Source Sans 3 (UI) · Source Serif 4 (display) · rem scale · OFL in `packages/ui/fonts/`

**TabBar icons (lucide):** Home · Calendar · Trophy · User

## Badge status → tone

See spec 0003 status map (`status.event.*`, `status.registration.*`, …). Subtle bg + semantic fg.

## Themes

- Light: Ivory page, Graphite text, Emerald primary.
- Dark: Emerald page, Ivory text, Champagne primary fill with Graphite on-primary.
- Mini App: Telegram `colorScheme` → `data-theme` on `<html>`; chrome via `setHeaderColor`/`setBackgroundColor` = `--lcc-bg`.
- PWA/Admin: `prefers-color-scheme`; admin `data-density="compact"`.
- FOUC: `:root:not([data-theme])` follows system preference.

## App import

```css
@import "@lcc/ui/theme.css";
/* Vite/Tailwind apps also: */
@source "../../../packages/ui/src";
```

## Contrast pairs (Vitest)

| Foreground            | Background           |
| --------------------- | -------------------- |
| `--lcc-fg`            | `--lcc-bg`           |
| `--lcc-on-primary`    | `--lcc-primary`      |
| `--lcc-muted`         | `--lcc-bg`           |
| `--lcc-border-strong` | `--lcc-bg` (≥ 3:1)   |
| `--lcc-on-accent`     | solid Champagne fill |
