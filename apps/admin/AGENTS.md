# Admin (`apps/admin`)

React 19 admin panel on `admin.<domain>` / local `:5174`. Closed surface: `noindex`, session on the server, RBAC on every mutating call.

## Conventions

- Feature folders under `src/features/<name>/`; share `@lcc/contracts`, `@lcc/i18n`, `@lcc/ui` with `apps/web`.
- Never import `@lcc/server` or Mini App platform code.
- Auth (feature 7, spec 0007): Telegram Login Widget → MFA enroll/challenge → `__Host-lcc_admin` via API. Secrets and TOTP verification stay on the server; client only holds short lived enrollment/mfa tokens in memory.
- Shell nav: A05 invites is live (`features/invites`); other A02–A11 sections remain placeholders until their features.
- Vite proxies `/v1` to the API (`VITE_API_PROXY_TARGET`, default `http://127.0.0.1:3001`). Bot username: `VITE_TELEGRAM_BOT_USERNAME`.
