# UI (`packages/ui`)

Design system Modern Heritage for Mini App, PWA, and admin. Spec: [docs/specs/0003-design-system/index.md](../../docs/specs/0003-design-system/index.md). Human guide: [docs/design/design.md](../../docs/design/design.md).

## Conventions

- Import `@lcc/ui/theme.css` and `@lcc/ui/components.css`; set theme via `ThemeRoot` / `useThemeRoot` on `<html>` only.
- No hex in app features (ESLint); brand hex lives in `theme.css`.
- Strings via `@lcc/i18n` `t()`; this package may import `@lcc/i18n` for chrome copy.
- Components are presentational view-models; apps map API data later.
- Club primitives include `TabBar` (floating frosted capsule, sliding thumb via inline `transform` + CSS transition, active text on accent), `AppHeader` (optional bell + unread badge), `EventCard` / `EventCardPast` (16/9 cover, optional `resultsTop` podium; `hostName` is a preformatted host line), `StandingsRow` (optional avatar + rating Δ tone), `RatingRow` (medal chrome when `rank <= 3`), `WdlBar` (optional games/win-rate labels + track), `MetricTiles`, `RatingHistogram` / `StrengthScatter` (S09 evening charts; labels passed in), `ShareEveningCard` (personal post-event share surface; labels passed in). Pill primary/secondary CTAs (`border-radius: 999px`).
- Fonts: `--lcc-font-ui` and `--lcc-font-display` are both Montserrat (synced from fontsource); run `pnpm --filter @lcc/ui fonts:sync` after upgrading fontsource packages. No Source Serif.
- Header horizontal bleed belongs in the app shell (`.app-shell > .lcc-header`), not in the primitive; fullscreen surfaces (e.g. clock) pad safe-area themselves.
