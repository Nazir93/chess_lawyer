# Admin (`apps/admin`)

React 19 admin panel on `admin.<domain>` / local `:5174`. Closed surface: `noindex`, session on the server, RBAC on every mutating call.

## Conventions

- Feature folders under `src/features/<name>/`; share `@lcc/contracts`, `@lcc/i18n`, `@lcc/ui` with `apps/web`.
- Visual parity (feature 59, spec 0058): `ThemeRoot` compact + `@lcc/ui/theme.css` / `components.css`; prefer `Button` / `TextField` / `Switch` / `BrandMark`; page chrome via `admin-panel`, `admin-list`, `admin-filters`, `admin-toggle-card`. Raw button styles use `:where(button):not(.lcc-btn):not(.lcc-switch)` so primitives keep variants. Strings only in `@lcc/i18n`.
- Never import `@lcc/server` or Mini App platform code.
- Auth (feature 7, spec 0007): Telegram Login Widget → MFA enroll/challenge → `__Host-lcc_admin` via API. Secrets and TOTP verification stay on the server; client only holds short lived enrollment/mfa tokens in memory.
- Shell nav: A02 dashboard first (feature 24, default after login); A03 applications, A12 leads, A04 members (list/detail + suspend/terminate/restore, feature 20; CSV export button for superadmin only, feature 26), A05 invites, venues (feature 31), events A06/A07 (create + check-in/organizers + announce blast, features 12–15 / 39 / 74), results A08 (features 21 / 75), rating A09 ledger/recalculate (feature 22), content A10 announcements/templates/broadcast (feature 25, spec 0029), and A11 audit/settings (Journal filters, Roles, BR settings, Erasure, feature 26, spec 0030) are live; other sections remain placeholders until their features. A11 nav is superadmin-only. Organizer-only sessions see dashboard + events + results.
- A06 create (feature 74, spec 0073): `privacyPolicyAck: true` on create body only; venue cover preview; unrated locked when not tournament. A08 desk (feature 75, spec 0074): round tabs + standings preview; CSV errors via `Fail.issues`. Styles: no ad hoc hex and no `border: 1px solid` (use tokens / inset box-shadow; `styles-parity` enforces).
- Pilot desk (feature 73, spec 0072): hash `#/members/:uuid` and `#/events/:uuid` (UUID only); `MemberPicker` pages active members (`limit=50`); check-in Telegram via participant `userId` + catalog; waitlist column is dense rank from the API; invite plaintext in `sessionStorage` (cleared on login phase and sign-out). Organizer sessions: venues 403 is non-fatal; hide create, row mutations, and organizer assign unless `canManage` (check-in only). Default audit journal excludes `AUDIT_READ` unless that action is filtered.
- Vite proxies `/v1` to the API (`VITE_API_PROXY_TARGET`, default `http://127.0.0.1:3001`). Bot username: `VITE_TELEGRAM_BOT_USERNAME`.
