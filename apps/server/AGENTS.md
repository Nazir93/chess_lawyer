# Server (`apps/server`)

NestJS modular monolith. Entry points: `src/main.api.ts`, `src/main.worker.ts`.

## Module layout

Each feature lives under `src/modules/<name>/` with layers `http` → `application` → `domain` ← `infra`. Public surface is only `index.ts`.

## Access / auth (features 5–7)

- Principal + TZ 3.2 matrix: `modules/access/domain` (pure) and `MatrixPolicy`. Global `admin`/`superadmin` roles stay on the principal even without active membership.
- Sessions: `@nestjs/authentication` + `PostgresSessionStore`; app cookie `__Host-lcc_app` (Lax). Admin cookie `__Host-lcc_admin` (Strict, BR06 absolute/idle via store clamp + pre-touch idle check). Soft-revoked rows must not appear in `listUserSessions`.
- Mini App auth: `POST /v1/auth/telegram/miniapp` — `verifyInitData`. PWA Login: `POST /v1/auth/telegram/login` — `verifyTelegramLogin`. Admin: `POST /v1/auth/admin/*` — Login → enroll/MFA tokens → TOTP/backup → admin cookie. Valkey replay kinds `initdata` / `tglogin` / `adminlogin`.
- `AdminClientPolicy.adminSurface`: `client === "admin"` and global admin/superadmin role. Env: `MFA_ENCRYPTION_KEY`, `ADMIN_ORIGIN`.
- Specs: `0004`, `0005`, `0006`, `0007`. ASVS: `docs/security/asvs-l2.md`.

## Invites (feature 8)

- Module `modules/invites`: issue/list/revoke/redemptions (admin) and redeem (app). Opaque `base64url` code, `INVITE_CODE_PEPPER` hash at rest, BR01–BR03 from `settings`.
- Redeem is atomic (`used_count < max_uses` + unique user); same user re-redeem is idempotent success. FailCounter scope `invite_redeem` (not shared with `admin_mfa`).
- Audit `INVITE_ISSUE` / `INVITE_REVOKE` / `INVITE_REDEEM` written in the same DB transaction as the state change.
- Spec: `docs/specs/0008-invites/index.md`.

## Database

- Schema: `src/db/schema/` (Drizzle, owned by module files). Shared client: `DbModule` (`DB`, `DB_POOL`).
- Commands: `pnpm --filter @lcc/server db:generate` · `db:migrate` (needs `DATABASE_URL`, local default `localhost:5433`).
- Migrations live in `apps/server/drizzle/`. Forward only; rollback = restore from backup.
- UUID v7 via `newId()` in application code. Spec: `docs/specs/0002-data-model/index.md`.

See root `AGENTS.md` and spec `docs/specs/0001-stack-and-architecture/index.md` for the dependency map and forbidden patterns. `pnpm depcruise` must stay green.
