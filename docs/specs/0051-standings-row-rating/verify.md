# Verify: standings row rating · spec 0051

## Commands

- [x] Zod `TournamentStandingRowSchema` has `rating` + `avatarUrl`; contracts build + depcruise green → AC-1, AC-6
- [x] Local `POST /v1/dev/sessions` + `GET /v1/events/:id/standings` on `Демо: завершённый рейтинговый`: rows include integer `rating`, `avatarUrl` null when no file → AC-2, AC-3
- [x] Unit: `standings-enrichment.test.ts` (mask + batch port + unbound port) → AC-2, AC-3, AC-4
- [x] Live API boots with `STANDINGS_RATING_PORT` via `StandingsRatingBridge` (no Nest cycle with RatingService) → AC-4
- [x] Web dist asset contains `avatarSrc` / `lcc-row--with-avatar` → AC-5

## UI / manual

- [x] `StandingsRow` accepts `avatarSrc`; S09 wires `rating` + `avatarUrl` → AC-5
- [x] Catalog mask applied on member standings (unit + live names) → AC-3

## Acceptance-criteria coverage

- AC-1 ✅ · AC-2 ✅ · AC-3 ✅ · AC-4 ✅ · AC-5 ✅ · AC-6 ✅

## Evidence (2026-12-06 local)

- API healthy after bridge fix (`StandingsRatingBridge` + exported `RatingStore`)
- Standings for `01a2235f-4944-7460-a1c5-b3d3590c63b8`: place 1 Анна Кедровая rating 1220; place 2 Кирилл Озёрный rating 1180; both `avatarUrl: null` (no demo avatars)
- vitest standings-enrichment + published-top3 green
- web `index-*.js` markers: avatarSrc / lcc-row--with-avatar
