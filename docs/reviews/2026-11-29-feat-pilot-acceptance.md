# Review, feat/customer-handoff (pilot + local-auth slices), 2026-11-29

**Reviewed by**: Claude Sonnet 5.5 (author on Composer/Auto)
**Scope**: 67 files (+5816/-44), branch vs origin/main, focused on pilot (spec 0033) and local-auth slices
**Verdict**: Changes requested

## Summary

The change adds the pilot and acceptance process (CI hygiene step, runbook, dry-run log, customer-blockers), local compose/nginx/Vite wiring, and the auth module (Mini App initData, Telegram Login, admin MFA, dev session issuer). The auth domain code is solid, with timing-safe checks, replay stores, a separate admin cookie, and BR03 lockouts. The headline problems are environment validation that silently passes unsafe defaults in staging/production, and a dev-session issuer that bypasses MFA. The runbook describes controls for it that the infra does not implement. Several docs and specs have also drifted from the actual state (Q01/Q17/Q21).

## Major

### 🟠 `CARD_QR_SECRET` default defeats the staging/production required check, `apps/server/src/env.ts:43` and `:99-105`

**Problem**: `CARD_QR_SECRET` is declared with `.default("local-card-qr-secret-change-me")`, so it is never empty. The `superRefine` guard that requires it for `api` in staging/production (`!data.CARD_QR_SECRET`) is therefore dead code. `env.test.ts` has no case for this secret, so the gap is not noticed.
**Why it matters**: If the secret is missing or misnamed in a staging/production env, the API boots with a publicly known HMAC key. Anyone can then forge BR07 membership QR tokens (the door check-in credential). The failure is silent, whereas `TELEGRAM_BOT_TOKEN`, `MFA_ENCRYPTION_KEY` and `INVITE_CODE_PEPPER` fail loudly.
**Suggested fix**: Remove the default (or default to empty) and enforce non-empty in staging/production. For local, supply the value through `.env.example` and compose. Alternatively, reject the known default string when `APP_ENV != local`. Add env tests for both staging and production.

### 🟠 `SESSION_COOKIE_SECURE` is not forced in staging/production, `apps/server/src/env.ts:34` and `apps/server/src/modules/auth/infra/admin-cookie.ts:12-18`

**Problem**: `SESSION_COOKIE_SECURE` uses `boolFromEnv`, which defaults to `false`. When false, cookie names drop the `__Host-` prefix, the `Secure` attribute is omitted, and the cookie is `lcc_admin` / `lcc_app`. `validateEnv` places no constraint on this when `APP_ENV` is staging or production. Only the compose files (`compose.staging.yml:49`, `compose.production.yml:29`) and `.env.example` set `1`.
**Why it matters**: A missing variable or a copy-paste from local silently downgrades admin sessions (Strict cookie, but now without Secure and without the `__Host-` host-binding guarantees). It also changes the cookie names the nginx/Caddy layers and clients expect. This contradicts the AGENTS.md rule that the session lives in a hardened `HttpOnly` cookie.
**Suggested fix**: Add a `superRefine` rule that `SESSION_COOKIE_SECURE` must be true for staging/production, with tests. Keep the HTTP-cookie fallback strictly for `APP_ENV=local`.

### 🟠 Dev session issuer bypasses MFA and the staging risk is undocumented in code, `apps/server/src/modules/auth/http/dev-session.controller.ts:57-123`

**Problem**: With `DEV_SESSION_ISSUER=1`, `POST /v1/dev/sessions` is `@Public()`. For `client: "admin"` it creates an admin session with `mfa: "verified"` for any existing user who holds the admin/organizer role. It needs no Telegram proof and no TOTP. It also inserts a new `users` row for any positive `telegramId`, with no rate limit and no audit entry (unlike `ADMIN_SIGN_IN`). The only guard is `APP_ENV !== production`. Staging is allowed by both `validateEnv` and this controller. `compose.local.yml:47,50` defaults the issuer to on, with superadmin `9000000001` and all ports published on 0.0.0.0.
**Why it matters**: Local use is acceptable and intentional. On staging, an exposed `/v1/dev/sessions` is a full admin takeover for anyone who knows or guesses a seeded admin `telegramId` (documented as `9000000001` in `demo-data.md`). It also lets anyone create unbounded user rows. Local compose on a shared or LAN network exposes the same hole.
**Suggested fix**:

- Add an audit entry on every dev session (marked as dev).
- Rate-limit the endpoint.
- Optionally require a shared dev token header, or allow the issuer only when `APP_ENV=local`. Staging could use a separate explicit flag.
- Bind compose ports to 127.0.0.1.
- Document the staging risk in the controller header and in `docs/handoff/demo-data.md`.
- Also fold in the duplicate production guard in `policy-probe.controller.ts:51`. `onModuleInit` also throws an HTTP exception (`ServiceUnavailableException`) at boot, where a plain `Error` is appropriate. `validateEnv` already blocks this, so the guard is a redundant second copy of the same rule.

### 🟠 Runbook claims an IP allow in Caddy for DEV_SESSION that does not exist, `docs/handoff/pilot-runbook.md:17` vs `infra/caddy/Caddyfile.staging:31-56`, `infra/compose/compose.staging.yml`

**Problem**: Runbook step 2 says `DEV_SESSION_ISSUER=1` only "за VPN / IP allow в Caddy". `Caddyfile.staging` has no `remote_ip` matcher and no `/v1/dev/*` block. Both the app and admin hosts route `/v1/*` straight to the API. In addition, `compose.staging.yml` does not forward `DEV_SESSION_ISSUER` at all (only `APP_ENV`, `SESSION_COOKIE_SECURE`, `SUPERADMIN_TELEGRAM_IDS` appear), so the documented procedure cannot be followed as written. Spec 0033 AC-6 and verify.md mark AC-6 as done on the strength of this text.
**Why it matters**: An operator following the runbook enables a public MFA-bypass endpoint on an internet-facing staging host, believing it is restricted. The AC-6 pass is based on documentation, not on an enforced control.
**Suggested fix**: Add a Caddy handler for `/v1/dev/*` that is `remote_ip`-restricted (default deny), and pass an explicit opt-in variable through `compose.staging.yml`. Alternatively, drop DEV_SESSION on staging from the runbook, as real Telegram Login on a staging bot is already preferred. Reopen AC-6 in verify.md until one of these lands.

### 🟠 Specs and docs drifted from state; `open-questions.md` rewritten wholesale, `docs/product/open-questions.md`, `docs/specs/0033-pilot-acceptance/index.md:30`, `docs/scope/pilot.md`

**Problem**:

- Q02–Q31 are flipped from `open` to `decided (default)` in one commit, with a new status that has no precedent. AGENTS.md says an `open` question must not be decided by the agent.
- Q17 and Q21 are marked `decided (default)` while their `TODO(customer)` ownership rows remain in `docs/handoff/index.md:29,32`. Spec AC-4 says to close them only when those rows lose the TODO.
- Spec 0033 still says "Assumed: Q01/Q33 unanswered" and "Q01/Q33 stay open". Q01 is now decided (физлицо) and `scope/pilot.md` still says "Q01 и Q33 закрыты".
- Q04 changed the starting rating (1500 to 1200) inside this doc rewrite.
- The `open-questions.md` tables were reflowed (large unrelated diff noise).

**Why it matters**: The document the agents treat as the source of truth no longer matches the spec, handoff, or process rule. Defaults the team chose are now indistinguishable from customer answers, and the pilot gate (AC-4) is internally inconsistent.
**Suggested fix**: Update spec 0033 (Assumed, AC-4, Status) and `scope/pilot.md` to match. Either revert Q17/Q21 to `open` or amend AC-4. Ask the owner to confirm the bulk `decided (default)` move explicitly, and keep it in a separate commit from the Q01/Q33 edits.

## Minor

### 🟡 AC-1 "pass" evidence rests on a chat tick and a stale commit, `docs/handoff/dry-run-log.md:24,36`

The reviewer tick cites a chat message ("закрываем"). Spec AC-1 requires a human executor distinct from the author. The executor is the repo owner and the actual steps were run as supporting agent proxy (worktree, container). The recorded commit `51f3754` is not HEAD (`343dd53`). Record the tag/commit actually executed, and have the human note which steps they ran personally.

### 🟡 Pilot acceptance tests only grep docs, `apps/server/src/db/seed/demo/pilot-acceptance.test.ts:10-37`

They assert that strings appear in markdown/CI files. This guards file presence and wording only (e.g. `/pnpm handoff:hygiene/` also matches a comment or a disabled step). It does not prove CI order ("after Dependency boundaries") or that the hygiene script passes. Accept as a lightweight lock, but anchor the CI check on the step `run:` line and its order, and run `handoff-hygiene` itself in a test.

### 🟡 Client IP is taken from the first `X-Forwarded-For` entry, `apps/server/src/modules/auth/http/admin-auth.controller.ts:52-57` (same in `app.api.module.ts:41`, invites, leads controllers)

Behind Caddy (`header_up X-Forwarded-For {http.request.remote.host}`) this is safe. Behind the new nginx configs (`$proxy_add_x_forwarded_for` in `apps/*/nginx.conf`) or direct local access, a client can prepend a forged value, which evades per-IP BR03 counters and throttling. `main.api.ts` sets `trust proxy 1`, so `req.ip` should be used instead of re-parsing the header. This is not exploitable on the documented staging topology; fix before any topology change.

### 🟡 MFA edge cases, `apps/server/src/modules/auth/application/admin-auth.service.ts:293-310, 413-415`

- Backup-code consumption is read-modify-write without a row lock, so two concurrent requests can both spend the same code.
- A TOTP code can be reused within its validity window (no last-used-step tracking).
- `backupPepper()` falls back to the literal `"pepper"` when `MFA_ENCRYPTION_KEY` is empty. Staging/production require the key, but the pepper is also derived from the encryption key, so rotating one invalidates the other.

Use `SELECT … FOR UPDATE` or a conditional update for backup codes, store the last accepted TOTP step, and use a separate pepper setting.

### 🟡 nginx static hosting lacks caching and security headers, `apps/web/nginx.conf`, `apps/admin/nginx.conf`, `apps/site/nginx.conf`

`sw.js`/`index.html` are not marked `no-cache`, so a service worker update can be delayed (the PWA uses `registerType: "prompt"`). No `X-Content-Type-Options` or CSP at this layer (Caddy adds them on staging/production only). `apps/site/nginx.conf` has no `X-Robots-Tag`, so AC-7 noindex relies on the build-time meta tag. `/live` and `/ready` are exposed through the web/admin nginx. Add `Cache-Control: no-cache` for `sw.js`/`index.html` and a noindex header on the site while Q33 is open.

### 🟡 CI hardening, `.github/workflows/ci.yml`, `.gitleaks.toml:14-17`

The workflow has no `permissions:` block (default token scope), and actions are pinned by tag, not SHA. The gitleaks regex allowlist `S3-compatible` suppresses any finding on a line containing that text, a global exception for a doc false positive. Narrow it to the specific file via `[[allowlists]]` paths or commit-specific fingerprints. Add `permissions: contents: read`.

### 🟡 `compose.local.yml` exposes everything on all interfaces with predictable credentials, `infra/compose/compose.local.yml:10-12,24,59`

Postgres (`lcc/lcc`, 5433), Valkey (6380, no auth) and the API (3000) are published on 0.0.0.0. Together with the default-on dev session issuer this is a risk on shared networks. Prefix ports with `127.0.0.1:`. The worker env still lacks several variables the worker now needs (see earlier review `2026-11-28-feat-ops-backups-monitoring.md`).

## Nits

- ⚪ `apps/server/src/modules/auth/http/dev-session.controller.ts:74`, `@Req() _req` is unused; the comment is wrong. Remove it.
- ⚪ `apps/server/src/db/migrate.ts:24`, `lock_timeout` is also applied to the migration DDL itself on that connection; consider scoping it, or note it in a comment.
- ⚪ `apps/server/src/db/migrate.ts:44`, `PRIVACY_OPERATOR_PLACEHOLDER` is read from `process.env` directly, bypassing `env.ts`.
- ⚪ `docs/handoff/licenses.md`, a 1055-line generated file in the diff; confirm it is regenerated by `pnpm licenses:report` and not hand-edited.

## Strengths

- Auth domain is cleanly layered (pure `domain/` verifiers for initData and Telegram Login with tests; replay stores keyed by kind; admin cookie isolated from the app cookie; admin routes never accept the app cookie).
- Admin flow has real defenses: BR03 fail counters by user and IP, single-use enroll/MFA tokens, encrypted TOTP secret, hashed backup codes, audit on sign-in/MFA failures.
- `validateEnv` already blocks `DEV_SESSION_ISSUER` in production at boot, and there are unit tests for it plus the `.env.example` round trip.
- `migrate.ts` serializes with an advisory lock and always unlocks and releases in `finally`.
- Spec 0033 keeps customer-owned decisions explicit instead of faking evidence (honest "blocked" verdict in verify.md).

## Test coverage

`TESTS = configured` (vitest). Covered: init-data and Telegram Login verification, TOTP, backup codes, MFA crypto, admin cookie helpers, replay store, env validation basics, live integration tests (gated on `DATABASE_URL`/`VALKEY_URL`, so they only run where those exist). Not covered: the staging/production required-secret rules for `CARD_QR_SECRET` and `SESSION_COOKIE_SECURE`, the dev-session controller (no test that it is off by default outside local, or that admin sessions are issued only for admin principals), the concurrent backup-code race, and the CI step ordering. `pilot-acceptance.test.ts` is a docs grep and gives little behavioral assurance.

## Resolved after review (2026-11-29)

- CARD_QR_SECRET default cleared; required in staging/production (+ env tests).
- SESSION_COOKIE_SECURE required in staging/production (+ env tests).
- DEV_SESSION_ISSUER allowed only when `APP_ENV=local` (env + boot); Caddy staging returns 404 for `/v1/dev/*`; runbook/demo-data updated.
- Local compose ports bound to `127.0.0.1`.
- Spec 0033 Assumed / pilot Done when / verify AC-6 aligned.
- Left open (follow-up): bulk `decided (default)` history on Q02–Q31 (pre-existing process); MFA backup-code race / TOTP step tracking; nginx cache headers.
