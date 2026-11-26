# Web (`apps/web`)

React 19 Mini App and PWA, one codebase. Shared screens and features; platform differences only under `src/platform/telegram` and `src/platform/pwa`.

## Conventions

- Features in `src/features/<name>/`.
- API types from `@lcc/contracts` only; UI strings from `@lcc/i18n`; primitives from `@lcc/ui`.
- Never import `@lcc/server` or anything under `apps/server`.
- Telegram SDK stays in the platform layer, not in features.
- Auth bootstrap (`features/auth`): `GET /v1/me` first. Mini App → `getInitData()` + `POST /v1/auth/telegram/miniapp`. PWA → Login Widget (`platform/pwa`) + `POST /v1/auth/telegram/login`. Same-origin API via Vite proxy / Caddy. Map auth error codes to i18n; never show raw server English. PWA install: `vite-plugin-pwa` shell-only (never cache `/v1`); logout clears runtime caches, keeps Workbox precache.
- Invites S03 (`features/invites`): deep link from Mini App `start_param` (also when a session already exists, via `getStartParamForRouting` on signed initData) or PWA `?invite=` (stripped after read, one-shot auto-submit); redeem via `POST /v1/invites/redeem`; CTA to application is placeholder until feature 9.
- Env: `VITE_TELEGRAM_BOT_USERNAME` (public) for the Login Widget.

_Drafted by /audit from the scaffold, worth a quick human pass._
