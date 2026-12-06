# UI (`packages/ui`)

Design system Modern Heritage for Mini App, PWA, and admin. Spec: [docs/specs/0003-design-system/index.md](../../docs/specs/0003-design-system/index.md). Human guide: [docs/design/design.md](../../docs/design/design.md).

## Conventions

- Import `@lcc/ui/theme.css` and `@lcc/ui/components.css`; set theme via `ThemeRoot` / `useThemeRoot` on `<html>` only.
- No hex in app features (ESLint); brand hex lives in `theme.css`.
- Strings via `@lcc/i18n` `t()`; this package may import `@lcc/i18n` for chrome copy.
- Components are presentational view-models; apps map API data later.
- Club primitives include `TabBar`, `AppHeader` (optional bell + unread badge), `EventCard` / `EventCardPast` (optional `resultsTop` podium), `StandingsRow` (optional avatar + rating Δ tone), `RatingRow`, `WdlBar` (optional games/win-rate labels + track), `ShareEveningCard` (personal post-event share surface; labels passed in).
- Fonts: `--lcc-font-ui` is Montserrat (synced from fontsource); run `pnpm --filter @lcc/ui fonts:sync` after upgrading fontsource packages.
- Header horizontal bleed belongs in the app shell (`.app-shell > .lcc-header`), not in the primitive; fullscreen surfaces (e.g. clock) pad safe-area themselves.
