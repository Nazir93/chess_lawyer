# Web (`apps/web`)

React 19 Mini App and PWA, one codebase. Shared screens and features; platform differences only under `src/platform/telegram` and `src/platform/pwa`.

## Conventions

- Features in `src/features/<name>/`.
- API types from `@lcc/contracts` only; UI strings from `@lcc/i18n`; primitives from `@lcc/ui`.
- Never import `@lcc/server` or anything under `apps/server`.
- Telegram SDK stays in the platform layer, not in features.
- Auth bootstrap (`features/auth`): `GET /v1/me` first. Mini App → `getInitData()` + `POST /v1/auth/telegram/miniapp`. PWA → Login Widget (`platform/pwa`) + `POST /v1/auth/telegram/login`. Same-origin API via Vite proxy / Caddy. Map auth error codes to i18n; never show raw server English. PWA: `vite-plugin-pwa` `injectManifest` (`src/sw.ts`) shell precache only (never `/v1`); push via `platform/pwa/push.ts` (standalone/iOS guard); logout revokes push then clears runtime caches, keeps Workbox precache.
- Invites S03 (`features/invites`): deep link from Mini App `start_param` (also when a session already exists, via `getStartParamForRouting` on signed initData) or PWA `?invite=` (stripped after read, one-shot auto-submit); redeem via `POST /v1/invites/redeem`.
- Application S04/S05 (`features/application`): draft/submit/status against `/v1/applications`; approved shows CTA to home.
- Home S06 (`features/home`): dark Emerald default (`usePlatformTheme`, Q25 / spec 0041); shared `@lcc/ui` `TabBar` (4 tabs) + `AppHeader` (bell + unread); `GET /v1/home` greeting/number/status; Now card; `sections.upcomingEvents` (cap 3) as `EventCard` list (`coverFileId` / `participantsPreview` / `hostName`; CTA via `eventCardCtaLabel` / waitlist position); `myRating` + WDL + `recentResults` medals; announcements preview + feed/detail; stable link to S11 my events; S16 bell → inbox (push banner + prefs live in inbox/profile, not Home). Specs: `0041`, `0043`, `0044`, `0046`.
- Rating S12 (`features/rating`): `GET /v1/ratings` leaderboard (`RatingRow`, Q30 Δ, provisional, `SkeletonRow` loading); opens catalog detail for visible members; `MemberRatingBlock` home-card lists for W/D/L + history (spec `0047`).
- Events S08/S09/S10 (`features/events`): upcoming/past tabs; type filter via `FilterSheet`; list `AppHeader` bell + `SkeletonEventCard` loading; detail + ICS, register/unregister/offers; `EventCard` cover via `coverFromFileId` + avatars from `participantsPreview`; list CTA via `eventCardCtaLabel` (register / waitlist place / open); upcoming status badge for closed/cancelled; S09 sections in `home-card` rhythm (about/venue/actions/no-shows); share «мой вечер»; evening `MetricTiles`; S11 `MyEventsScreen`. Specs: `0036`, `0038`, `0039`, `0040`, `0043`, `0045`, `0046`.
- Profile S15 (`features/profile`): `GET/PATCH /v1/me/profile`, settings/visibility, `PhotoUpload` avatar, language preference via `PATCH /v1/me/settings` (UI stays ru until en dictionary); erasure request; webPush toggle; MetricTiles summary; menu opens S11 my events, S14 catalog, S07 card, S17 scanner (spec `0047`).
- Catalog S14/S13 (`features/catalog`): `GET /v1/catalog/members` search/filter + member card (`AppHeader`, hero, `MemberRatingBlock` with WDL track / history); privacy mask on fields.
- Card S07 / S17 (`features/card`): membership QR (`GET /v1/me/card`) + door scanner (`POST /v1/checkin/verify`).
- Notifications S16 (`features/notifications`): `GET /v1/notifications` + mark read; deep links to event/application; API `cache: no-store`; install/push banner gated on `webPush` pref (errors map denied/install/api separately).
- Env: `VITE_TELEGRAM_BOT_USERNAME` (public) for the Login Widget.

_Drafted by /audit from the scaffold, worth a quick human pass._
