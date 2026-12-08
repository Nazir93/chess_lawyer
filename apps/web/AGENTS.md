# Web (`apps/web`)

React 19 Mini App and PWA, one codebase. Shared screens and features; platform differences only under `src/platform/telegram` and `src/platform/pwa`.

## Conventions

- Features in `src/features/<name>/`.
- API types from `@lcc/contracts` only; UI strings from `@lcc/i18n`; primitives from `@lcc/ui`.
- Never import `@lcc/server` or anything under `apps/server`.
- Telegram SDK stays in the platform layer, not in features.
- Auth bootstrap (`features/auth`): `GET /v1/me` first. Mini App → `waitForInitData` / `getInitData()` + `POST /v1/auth/telegram/miniapp`. When initData is empty, `?handoff=` → `POST /v1/auth/telegram/handoff` (strip query after). PWA → Login Widget (`platform/pwa`) + `POST /v1/auth/telegram/login`. Entry/auth screens use `shell--auth` (`box-sizing: border-box`). P02 `InstallPrompt`: numbered steps, copy-URL primary, open-in-browser only inside Telegram (spec `0057`). Same-origin API via Vite proxy / Caddy; staging may serve vendored `/telegram-web-app.js`. Map auth error codes to i18n; never show raw server English. PWA: `vite-plugin-pwa` `injectManifest` (`src/sw.ts`) shell precache only (never `/v1`); push via `platform/pwa/push.ts` (standalone/iOS guard); logout revokes push then clears runtime caches, keeps Workbox precache.
- Invites S03 (`features/invites`): deep link from Mini App `start_param` (also when a session already exists, via `getStartParamForRouting` on signed initData) or PWA `?invite=` (stripped after read, one-shot auto-submit); redeem via `POST /v1/invites/redeem`; UI on `shell--auth` + `auth-panel` (spec `0057`).
- Application S04/S05 (`features/application`): draft/submit/status against `/v1/applications`; approved shows CTA to home; `shell--auth` form/status with profession admin-only hint and message soft-cards (spec `0057`). Hooks must run before any early return (inbox overlay).
- Home S06 (`features/home`): dark Emerald default (`usePlatformTheme`, Q25 / specs 0041–0042); profile can switch light via `lcc.theme` localStorage (props from `App`); shared `@lcc/ui` `TabBar` (4 tabs) + `AppHeader` (bell + unread); `GET /v1/home` greeting/number/status; Now card (clock + trainers CTAs, full-width stack); `sections.upcomingEvents` (cap 3) as `EventCard` list (`coverFileId` / `participantsPreview` / host line via `events.organizerLabel`; CTA via `eventCardCtaLabel` / waitlist position); `myRating` + WDL + `recentResults` medals; announcements preview + feed/detail; stable link to S11 my events; S16 bell → inbox (push banner + prefs live in inbox/profile, not Home). Specs: `0041`, `0042`, `0043`, `0044`, `0046`, `0034`, `0055`, `0057`.
- Trainers (`features/trainers`, specs `0055` / `0056`): Home «Тренажёры» → `TrainersFlow` hub; Sprint (timed) + Mate in 1 (untimed) on Assumed fictional FEN bank; `PuzzleBoard` UCI match; no `/v1`, no LCC Rating; quiz / mate-in-N follow-up.
- Rating S12 (`features/rating`): `GET /v1/ratings` leaderboard (`RatingRow` medals for rank ≤ 3, Q30 Δ, provisional, `SkeletonRow` loading); opens catalog detail for visible members; `MemberRatingBlock` home-card lists for W/D/L + history (specs `0047`, `0057`).
- Events S08/S09/S10 (`features/events`): upcoming/past segmented toggles (`role=group`); type filter via `FilterSheet`; list `AppHeader` bell + `SkeletonEventCard` loading; detail + sticky register dock above TabBar; `EventCard` 16/9 / past `EventCardPast` with `resultsTop` podium; cover via `coverFromFileId` + avatars; list CTA via `eventCardCtaLabel`; S09 standings / share / evening tiles; S11 `MyEventsScreen` past podium. Specs: `0036`, `0038`, `0039`, `0040`, `0043`, `0045`, `0046`, `0050`, `0051`, `0053`, `0054`, `0057`.
- Profile S15 (`features/profile`): `GET/PATCH /v1/me/profile`, settings/visibility, `PhotoUpload` avatar, language preference via `PATCH /v1/me/settings` (UI stays ru until en dictionary); light theme toggle (`lcc.theme`); erasure request; webPush toggle; MetricTiles summary; menu opens S11 my events, S14 catalog, S07 card, S17 scanner (specs `0042`, `0047`, `0057`).
- Catalog S14/S13 (`features/catalog`): `GET /v1/catalog/members` search/filter + member card (`AppHeader`, hero, about in home-card, `MemberRatingBlock`); privacy mask on fields.
- Card S07 / S17 (`features/card`): membership QR (`GET /v1/me/card`, draw after canvas mount) + door scanner (`POST /v1/checkin/verify`); both use `AppHeader`.
- Notifications S16 (`features/notifications`): `GET /v1/notifications` + mark read; soft-card inbox rows; deep links to event/application; API `cache: no-store`; install/push banner gated on `webPush` pref (errors map denied/install/api separately).
- Env: `VITE_TELEGRAM_BOT_USERNAME` (public) for the Login Widget.

_Drafted by /audit from the scaffold, worth a quick human pass._
