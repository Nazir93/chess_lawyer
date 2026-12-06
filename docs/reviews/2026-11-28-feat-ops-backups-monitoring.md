# Review, feat/ops-backups-monitoring (spec 0031), 2026-11-28

**Reviewed by**: Claude Sonnet 5.5 (author on Composer)
**Scope**: ~45 files (observability, health, bootstrap/env, compose staging/production/backup-smoke, caddy, postgres image, infra scripts, k6, docs/ops, ops workflows), uncommitted
**Verdict**: Blocked (author follow-up 2026-11-28: C1–C3 and H1–H5 addressed in tree; staging k6/chaos still need real staging)

Severity mapping to the review guide: Critical = Blocker, High = Major, Medium/Low = Minor.

## Summary

The change lays out the full ops package from spec 0031 (WAL-G image, dual api/worker compose, Caddy, digest deploy, k6, runbooks). The shape is right: only Caddy publishes ports, there are separate S3 role env vars, and the age gate fails closed. The execution has gaps that would fail in production. The backup sidecar cannot reach Postgres, so no base backup would succeed. The restore drill cannot fail and probably cannot start recovery. The api containers have no restart policy. The advisory lock in `migrate.sh` is released immediately. The SIGTERM drain closes the DB pool before it flips to 503. CI and test scripts mostly grep for strings, so none of these would be caught. Everything below was found by reading the code. Nothing was run, because there is no Docker or S3 target here.

---

## Critical

### 🔴 C1. Backup sidecar cannot connect to Postgres, and `curl` is purged from the image, `infra/compose/compose.production.yml:160-188`, `infra/postgres/backup-cron.sh:21-31`, `infra/postgres/Dockerfile:24`

**Problem**:

- The `backup` service runs `wal-g backup-push $PGDATA` in a separate container. It mounts the data volume read-only, but sets no `PGHOST`, `PGUSER`, `PGPASSWORD` or `PGDATABASE`. `backup-push` has to call `pg_backup_start`/`pg_backup_stop` over libpq. With no `PGHOST` it falls back to `/var/run/postgresql`, a socket that does not exist in the sidecar. Every run exits non-zero.
- The Dockerfile runs `apt-get purge -y curl`. `backup-cron.sh` pushes to Kuma with `curl ... || true`. Even a successful push never reaches Kuma, and the `|| true` hides the failure.
- `compose.backup-smoke.yml` and `backup-smoke.sh` run `backup-push` via `exec -u postgres` inside the Postgres container, over the local socket. That is not the production topology (sidecar, root, TCP, read-only mount), so CI cannot see this.

**Why it matters**: AC-1 and NFR07 are not met. No base backup is taken, and the first alert is the age gate blocking a deploy. WAL is archived but has no base to restore from.

**Suggested fix**:

- Give the sidecar the connection env (`PGHOST=postgres` plus credentials from a dedicated role), or run `backup-push` inside the Postgres container, for example with `docker compose exec` from a host cron or a loop in the Postgres container.
- Keep `curl` in the image, or push with `wget` or a node/bash `/dev/tcp` alternative. Fail loudly when the push fails.
- Make the smoke test use the same topology as production.

### 🔴 C2. Restore drill can neither fail nor start recovery, `infra/scripts/restore.sh:35-80`

**Problem**:

- The spot checks are bare `SELECT CASE WHEN COUNT(*) > 0 THEN 1 ELSE 0 END` statements. `ON_ERROR_STOP` only trips if a table is missing. Empty tables, a stale `max(created_at)`, or a `0` result all exit 0, and the script then appends `Result: pass` to `restore-log.md`.
- Freshness is checked only on `audit_logs`, not on the named tables the spec lists.
- There is no `recovery.signal` and no `restore_command` (`wal-g wal-fetch`). WAL-G base backups do not contain `pg_wal` segments, so Postgres will most likely refuse to start ("could not locate required checkpoint record"). The `pg_isready` loop then falls through, `psql` fails, and the drill never reaches the checks.
- The restore container uses stock `postgres:17`, not the wal-g image. If someone fixes the restore by adding wal-g, the restored `postgresql.auto.conf` still contains `archive_mode=on` and `archive_command=wal-g wal-push`. A temp instance with prod credentials would push WAL into the production prefix and corrupt the timeline. The restore must set `archive_mode=off`.
- The spec requires a one-off `api` against the restored DB to get `/ready` 200. Only a dead `api-restore` stub with `profiles: [skip-default]` exists.

**Why it matters**: The drill is the only proof of RTO and RPO and a Sev1 gate for feature 28. As written it either never works or passes vacuously.

**Suggested fix**:

- Write `recovery.signal` and a `restore_command`, and set `archive_mode=off` in the temp instance. Wait for recovery to finish with `pg_is_in_recovery()`.
- Turn each check into an assertion that exits non-zero (`\gset` plus `DO $$ ... RAISE`, or compare in bash).
- Run the one-off api `/ready` check.
- Log failures too. A drill that fails silently is worse than none.

### 🔴 C3. `api-1`/`api-2` have no `restart:` policy, `infra/compose/compose.production.yml:55-76`

**Problem**: The `x-api-image` anchor sets `stop_grace_period`, `healthcheck` and `networks`, but no `restart`. The worker anchor, `web`, `admin`, `site` and the staging `api` all have `restart: unless-stopped`.

**Why it matters**:

- An api OOM-kill or crash leaves that instance down permanently. The "one process fails, auth and register stay up" claim (AC-3, NFR12) only holds for the first failure.
- After a host reboot or Docker restart, both apis stay down while Caddy and Postgres come back. That is a full outage.
- `chaos-api.sh` kills `api-1` and never restarts it.

**Suggested fix**: Add `restart: unless-stopped` to the api anchor. Add a compose-parse test that every long-running service has a restart policy.

---

## High

### 🟠 H1. `pg_advisory_lock` in `migrate.sh` is released immediately, `infra/scripts/migrate.sh:11-22`

**Problem**: The lock is taken in a one-shot `psql` session that exits at the end of the heredoc. Session-level advisory locks are released on disconnect. The migration then runs in a different process (`tsx src/db/migrate.ts`), which has no lock. The `trap cleanup` unlock runs in a new session and does nothing. `migrate.ts` takes no lock either. `lock_timeout` never matters because nothing contends. `backup-age-gate.test.sh` and the CI stub only `grep` for `pg_advisory_lock` and `300`.

**Why it matters**: Concurrent deploys, or a deploy overlapping a manual migrate, can run Drizzle migrations at the same time. The AC-4 invariant is not implemented, while the tests say it is.

**Suggested fix**: Take the lock in the same connection that runs the migrations, for example inside `migrate.ts` with one pooled client, `pg_advisory_lock` on it, and a bounded `lock_timeout`. Alternatively hold the psql session open for the duration of the migration. Test it with two concurrent runs.

### 🟠 H2. `deploy.sh` assumes host tooling and network paths that do not exist in the production topology, `infra/scripts/deploy.sh:33-39`, `infra/scripts/migrate.sh:21-22`, `infra/scripts/backup-age-gate.sh:30`, `infra/scripts/deploy.sh:20-23,72-83`

**Problem**:

- `migrate.sh` runs `pnpm exec tsx src/db/migrate.ts` from the repo checkout on the host. That means the migration code comes from the host checkout, not from `IMAGE_DIGEST`, so version skew is possible. It also needs node, pnpm and dev dependencies on the VPS. Postgres is on the internal Docker network only, so the host cannot reach `postgres:5432`. (I could not check what the api image contains because `apps/server/Dockerfile` is outside this review's scope.) Run the migration from the image being deployed, on the compose network, for example `docker compose run --rm api-1 node dist/migrate.js`.
- `backup-age-gate.sh` calls `wal-g` on the host. wal-g exists only in the Postgres image, and no doc asks for it on the host.
- `deploy.sh` only runs `up -d --no-deps api-1/api-2/worker-*`. It never starts or updates `web`, `admin`, `site`, `caddy`, Postgres, Valkey or the GlitchTip stack. The first deploy does not bring up the stack, and static clients are never rolled out by digest.
- `LCC_WEB_IMAGE`, `LCC_ADMIN_IMAGE` and `LCC_SITE_IMAGE` default to the API image. If they are unset, the SPA and site containers silently run the API image, so `app.`, `admin.` and the site serve an API container on the wrong port.
- There is no deploy lock (`flock`), no `IMAGE_DIGEST` format check, and `source "$ENV_FILE"` evaluates the secrets file as shell, so special characters in values break or execute.
- The spec says `IMAGE_DIGEST` comes from the env file, but the script requires it in the environment before it sources the file.

**Why it matters**: A deploy would break at the migrate or age-gate step, or deploy partially. Fixing it under pressure is risky.

**Suggested fix**: Run migrate and the age gate as `docker compose run` against the postgres/wal-g image. Make the deploy bring up and update all services, including `web`, `admin` and `site`, with explicit digests and no API-image default. Add a flock, validate `sha256:[0-9a-f]{64}`, and parse the env file with `docker compose --env-file` or `docker run --env-file` instead of `source`.

### 🟠 H3. `--bootstrap` and `BACKUP_GATE=off` fail open, `infra/scripts/backup-age-gate.sh:8-16`, `.env.example:65`

**Problem**:

- `--bootstrap` unconditionally skips the gate. The comment says "caller must confirm empty schema", and `deploy.sh` just forwards the flag. The spec says `--bootstrap` is allowed only when the app schema is empty, but nothing checks that.
- `BACKUP_GATE=off` is honoured regardless of `APP_ENV`. `.env.example` defaults it to `off`, so a production env file copied from the example has no gate.
- `compose.staging.yml:154` sets `BACKUP_GATE` on the `backup` container, where nothing reads it. The gate runs on the host.

**Why it matters**: One flag on a populated production DB, or one forgotten line in the env file, removes the pre-migration backup guarantee.

**Suggested fix**: In bootstrap mode, run a count query against `information_schema.tables` (or `memberships`) and refuse if it is non-empty. Ignore `BACKUP_GATE=off` unless the `APP_ENV` or compose file says staging, and default it to `on` in `.env.example`.

### 🟠 H4. SIGTERM drain closes the DB pool before it flips to 503, `apps/server/src/infra/observability/drain.service.ts:15-18`

**Problem**: Nest runs `onModuleDestroy` hooks first (`nest-application-context.js:159-162`), then `beforeApplicationShutdown`, then the HTTP server close. `DbPoolCloser.onModuleDestroy` does `pool.end()` and the Valkey closers call `quit()`. So `draining = true` only gets set after the DB and Valkey connections are closed. The server then accepts requests for 5 seconds with a dead pool.

**Why it matters**: During that window every request that touches the DB returns 500, and GlitchTip gets an event for each one. `/ready` returns 503 only because `ping()` fails, not because of the drain flag. Every deploy and every `docker stop` produces a burst of 500s, which is the opposite of AC-3. The unit test checks only the flag, not the shutdown order.

**Suggested fix**: Flip the flag in a SIGTERM/SIGINT handler registered in `main.api.ts` before `app.close()`. Wait 5s, then close. Alternatively use `OnApplicationShutdown`-independent ordering. Add an e2e test that sends SIGTERM to a real process and asserts `/ready` is 503 while the DB still answers.

### 🟠 H5. Caddy does not retry, and the chaos test is both incorrect and permissive, `infra/caddy/Caddyfile.production:18-28`, `infra/scripts/chaos-api.sh:6-72`

**Problem**:

- `reverse_proxy` has active health checks (2s interval, 2 fails) but no `lb_try_duration`/`lb_try_interval`. When `api-1` dies, or is recreated during deploy, requests routed to it return 502 for at least 4–6 seconds. Requests are not retried on `api-2`.
- A SIGKILL (the chaos case) gives no drain at all.
- The drain wait is 5s, which is borderline against the 4s detection window.
- `chaos-api.sh` tolerates up to 8 failures (502/503/000), against the spec's "one drained request".
- The auth `curl` has no `-c /tmp/chaos-cookies.txt`, so the register call has no session cookie. It sends the same `Idempotency-Key` for all 30 iterations. The first register would return 401 and be counted as `fail`, so the script cannot pass.
- It defaults `COMPOSE_FILE` to production, kills the production `api-1`, and never restores it.
- Staging has a single `api`, so there is no `api-1` there.

**Why it matters**: NFR12 (one process failing must not break sign-in and register) is not met and is not tested in a meaningful way.

**Suggested fix**:

- Add `lb_try_duration 5s` and `lb_try_interval 250ms`. Dial errors are safe to retry, including for POST.
- Fix the script: save cookies, use a unique idempotency key per iteration, tighten the pass criteria to the spec, restart `api-1` afterwards, and refuse to run against production without an explicit flag.

### 🟠 H6. Worker and api env are incomplete for production features, `infra/compose/compose.production.yml:42-53,12-40`, `infra/compose/compose.staging.yml:88-98`

**Problem**: The worker env lacks `APP_ORIGIN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `TELEGRAM_BOT_USERNAME`, `PUBLIC_SITE_ORIGIN`, and `CARD_QR_SECRET`/`MFA_ENCRYPTION_KEY` (the worker now loads `AuthModule`/`AccessModule`). The notification consumers read `APP_ORIGIN` (`notify-dispatch.service.ts:104`, `application-outbox.consumer.ts:102`). `env.ts` defaults it to `http://localhost:5173`, so bot messages and buttons from the worker would point at localhost. `push.service.ts` reads `VAPID_PUBLIC_KEY`, so Web Push is silently off in the worker. The api env lacks `LEADS_PUBLIC_ENABLED` and `SMARTCAPTCHA_SERVER_KEY`, so the public leads form is disabled (`leads.service.ts:40`) or fails captcha in staging and production. `THROTTLE_OVERRIDE_HIGH` in staging is read nowhere (see H10). The worker validation in `env.ts` only enforces secrets for `ROLE=api`, so none of this fails at startup.

**Why it matters**: The deploy comes up green and the failures show up only as wrong links, missing pushes and a dead lead form.

**Suggested fix**: Share one env anchor for api and worker. Extend `env.ts` `superRefine` to require `APP_ORIGIN` (non-localhost) and the other values for both roles in staging and production. Add a compose-vs-`env.ts` consistency check in CI.

### 🟠 H7. PII reaches GlitchTip and logs through error messages, `apps/server/src/infra/observability/glitchtip.filter.ts:58-95`

**Problem**: The filter sends `err.message` and the stack to GlitchTip. Drizzle 0.44 `DrizzleQueryError` builds its message as `Failed query: ${query}\nparams: ${params}`, which includes bound values such as telegram id, phone and username. pg errors also carry `detail` ("Key (telegram_id)=(…)"). `path` keeps path parameters. `LOG_REDACT_PATHS` only masks object keys, not message strings, and Nest's default exception handler logs the same message. The `fetch` to GlitchTip has no timeout and there is no dedup or rate limit, so a 5xx storm becomes an event storm into a 512 MB GlitchTip.

**Why it matters**: This violates the AC-2 invariant "Logs/GlitchTip never include phone, username…" and the 152-FZ data-minimisation rule. A storm during an outage also amplifies the incident.

**Suggested fix**: Strip or replace messages for `DrizzleQueryError`/pg errors (send the error class and SQLSTATE only). Replace `params:` content before logging or sending. Add `AbortSignal.timeout`, a small in-memory rate limit, and parameterised route templates instead of raw URLs. Add a test that feeds a `DrizzleQueryError` with a phone number and asserts the payload does not contain it.

### 🟠 H8. Restore drill publishes the restored production DB on all interfaces, `infra/scripts/restore.sh:49-52`

**Problem**: The generated compose publishes `55432:5432` on `0.0.0.0` with `listen_addresses=*`. The data directory is the prod base backup, so the prod roles and password hashes apply (`POSTGRES_PASSWORD` is ignored on an initialised cluster). Docker-published ports bypass UFW, so the firewall doc does not protect this. The script also writes `infra/compose/compose.restore-temp.yml` into the repo checkout on the production host.

**Why it matters**: For the duration of each drill, a full copy of club PII sits on a public port, behind prod credentials only.

**Suggested fix**: Do not publish a port. Run the checks through `docker exec` or on a private network. Keep the generated compose file in `$TMP_DIR`. If a port must be published, bind it to `127.0.0.1`.

### 🟠 H9. `X-Frame-Options: DENY` on `app.*` breaks the Telegram Mini App in Telegram Web, `infra/caddy/Caddyfile.production:11`, `infra/caddy/Caddyfile.staging:11`

**Problem**: The shared `security_headers` snippet sets `X-Frame-Options "DENY"` on every host, including `app.` and `staging.app.`. Telegram Web (web.telegram.org) embeds Mini Apps in an iframe. XFO takes effect even though the CSP is report-only, and it contradicts the spec's own `frame-ancestors https://web.telegram.org …` allowlist.

**Why it matters**: Telegram Web users get a blank frame. This is exactly the kind of failure NFR05 and the client matrix should catch, but the matrix is empty.

**Suggested fix**: Remove XFO from the `app.` host and rely on `frame-ancestors` (enforced once the CSP leaves report-only). Keep DENY on `admin.` and the site.

### 🟠 H10. k6 scenarios do not test what AC-5 asks, `infra/load/*.js`, `infra/compose/compose.staging.yml:62`

**Problem**:

- `THROTTLE_OVERRIDE_HIGH` is not read anywhere in `apps/`. The global throttler is 120 requests per 60s per IP (`app.api.module.ts`), and k6 runs from one IP, so most of the 100/200 VU load gets 429.
- `concurrent-200.js` accepts any status below 500 for home/events/ratings, and `checks` have no thresholds. Fast 401/403/429 responses lower p95, so the "p95 ≤ 800 ms" pass is meaningless.
- `register-peak.js` never asserts `count ≤ capacity` (the summary only prints a note), and it is not in `ops-k6.yml`.
- Every iteration re-authenticates with `auth_date` at one-second granularity. A VU iterating within the same second sends an identical initData hash, which the server's replay protection will reject. Auth dominates the traffic mix.
- There is no seed script or doc for the "N fictional members" (users 100000+, 200000+, 300000+).
- `mixed-reads.js` is described as a reads-only 100-VU scenario with a weighted list, but it is flat.

**Why it matters**: NFR02 and NFR13 evidence from these scripts would be false-green or noisy. An invalid result is worse than none for the handoff.

**Suggested fix**:

- Implement the staging throttle override on the server (with a staging-only guard), or use an allowlist.
- Authenticate once in `setup()` or per VU, not per iteration.
- Add `checks` thresholds (`rate>0.99`) and require 2xx.
- Query the capacity count via the admin API in `handleSummary`/`teardown` and fail the run when it is exceeded.
- Add a seed script.
- Run `register-peak` in the workflow.

### 🟠 H11. CI smoke job cannot run, and the smoke test does not do what AC-1 says, `.github/workflows/ops-backup-smoke.yml:9-16`, `infra/scripts/backup-smoke.sh:39-103`

**Problem**: The job runs `bash infra/scripts/backup-smoke.sh` right after checkout. The script runs `node` in `apps/server` and imports `@aws-sdk/client-s3`, but the workflow has no `setup-node`, `pnpm install` step or built dependencies, so the import fails. If it did run, it stops after `backup-fetch` into `/tmp/restore-fetch`. It does not start Postgres from the fetched data, replay WAL, or run the table checks, which the spec lists as "same checks". It uses `minio/minio:latest`. The second job, `deploy-digest-stub`, only greps for strings.

**Why it matters**: There is no automated evidence for backup-restore correctness. C1 and C2 pass through this "test".

**Suggested fix**: Create the bucket with the `mc` image or `aws-cli` in compose instead of Node on the host. Extend the smoke test to restore, replay and assert counts. Pin the MinIO tag. Replace the grep stubs with real behaviour tests (age gate with a fake `wal-g` on `PATH`, two concurrent migrate runs).

---

## Medium

### 🟡 M1. Worker never exits on SIGTERM when queue push is configured, `apps/server/src/infra/observability/queue-health.service.ts:22-32`

`setInterval` is never cleared (no `OnModuleDestroy`). All the other pollers clear their timers. `main.worker.ts` resolves after `app.close()`, but the live interval keeps the event loop alive, so the process runs until Docker's 60s `stop_grace_period` sends SIGKILL. Every worker deploy waits the full 60s and ends in a hard kill. After `close()` the pool is gone, so late ticks log warnings. Clear the timer in `onModuleDestroy`, `unref()` it, and add an `AbortSignal.timeout` to the `fetch`.

### 🟡 M2. Workers are not verified or rolled back, `infra/scripts/deploy.sh:48-87`, `infra/compose/compose.production.yml:78-89`

Workers have no healthcheck, and `up -d --no-deps worker-1 worker-2` does not wait for anything. A crash-looping new worker still ends in "deploy ok", and `previous_digest` is overwritten with the bad digest. `rollback()` only restarts `api-1` and `api-2`, so a failure at the worker step leaves the new workers running against rolled-back APIs. Add a worker healthcheck (for example the queue push, or a DB ping process), roll workers one by one with a wait, and roll back all four. Also, `previous_digest` is written only after success, so a retried deploy of an already-bad digest cannot be told apart from a rollback target.

### 🟡 M3. WAL archive failure fills the disk, and nothing alerts on it, `infra/postgres/docker-entrypoint-walg.sh:6`, `infra/compose/compose.staging.yml:116-121`

If S3 is unreachable, the keys are wrong or the bucket is full, `archive_command` keeps failing and Postgres keeps every WAL segment until the volume is full and the DB panics. Only the base backup is monitored. Staging makes this worse: `${WALG_S3_ACCESS_KEY:-}` allows empty credentials while `archive_mode` stays on. Monitor `pg_stat_archiver.last_failed_time`/`failed_count` and volume usage, push to Kuma, and in staging either require credentials or disable archiving.

### 🟡 M4. Daily 03:00 MSK trigger is a minute-match polling loop, `infra/postgres/backup-cron.sh:5-11`, `infra/compose/compose.production.yml:166-171`

The loop is `backup-cron.sh; sleep 60`, and each iteration takes slightly longer than 60s. The clock minute drifts, so a given `03:00` minute will eventually be skipped. A restart or a long previous run around 03:00 also skips the day, with no catch-up. The next signal is a failed deploy gate up to a day later. Use a real scheduler (host cron, `supercronic`), or compare "last backup older than 24h and MSK hour ≥ 3" against `backup-list`. Check the container has tzdata, because `TZ=Europe/Moscow date` silently falls back to UTC without it.

### 🟡 M5. S3 retention and protection model has holes, `docs/ops/secrets.md:11-19`

- Lifecycle is time-based, and the doc says "expire base backups after 7 daily" as if it kept the last N. If `backup-push` silently stops, lifecycle deletes all base backups and WAL after 7 days and leaves nothing to restore. Set the expiry well above the worst-case detection time and say so in the doc.
- A put+list key can still overwrite existing objects. A compromised Postgres host could replace backups with garbage. The doc does not require bucket versioning or object lock.
- Nothing says `WALG_LIBSODIUM_KEY` must be created in a specific format, or whether `WALG_LIBSODIUM_KEY_TRANSFORM` is needed. The smoke key is a 40-char base64 string. Depending on wal-g behaviour, a key that is not exactly 32 bytes either fails or is truncated differently from what the operator expects.
- The offline customer key copy is only "noted"; a restore test with only that copy is not part of the drill.

### 🟡 M6. wal-g binary supply chain and runtime deps, `infra/postgres/Dockerfile:4-22`

The wal-g tarball is downloaded from GitHub with no checksum check, so "pinned" only pins the version. `postgres:17-bookworm` and other base images are floating tags. The Ubuntu 20.04 build is assumed to include libsodium support, and libsodium-linked builds may need `libsodium23` at runtime, which is not installed. Verify with `ldd`/`wal-g --help` in the build and fail the image build if encryption is unavailable. Add a `sha256sum -c` step.

### 🟡 M7. Postgres archive settings exist only as an initdb script, `infra/postgres/docker-entrypoint-walg.sh:3-13`, `infra/postgres/postgresql-walg.conf`

`/docker-entrypoint-initdb.d` runs only for an empty data directory. An existing volume (for example one created with the local compose) gets no `archive_mode`/`archive_command` after upgrading to this image. The `conf.d` copy is never included by `postgresql.conf` and is dead. Pass `-c archive_mode=on -c archive_command=… -c archive_timeout=300 -c wal_level=replica` on the `postgres` command line, and delete the dead file.

### 🟡 M8. Request id never reaches the logs, and 503 bodies are not empty, `apps/server/src/infra/observability/request-id.middleware.ts`, `health.controller.ts:35-47,48-61`

The id is set on the request and response, but `requestId` is only read by the GlitchTip filter. The app has no access log and no logger context, so a user-visible `X-Request-Id` cannot be found in the JSON logs. The spec's AC-2 intent (correlation) is not delivered. Also, `/healthz` returns a JSON error body on 503, where the spec says empty. Add a request log line (method, route template, status, duration, requestId), or `AsyncLocalStorage` for the logger. Return an empty body for `healthz` failures.

### 🟡 M9. Log redaction is key-name only and incomplete, `apps/server/src/infra/observability/log-redaction.ts:6-32`

The spec asks for patterns (`*token*`, `*secret*`, `totp*`). The implementation lists 25 exact names. Keys such as `csrfToken`, `inviteCode`, `code`, `apiKey`, `privateKey`, `p256dh`, `auth`, `endpoint` (push subscription), `email`, `firstName` and `lastName` pass through. Message strings (for example `Failed query … params: …`, or a connection string in a pg error) are not redacted at all. Use a predicate-based redactor if the Nest redactor supports it, or a regex pass over serialised messages, and add a test with nested and string cases.

### 🟡 M10. Queue health is only half of the spec, `apps/server/src/infra/observability/queue-health.service.ts:7-11`, `docs/ops/monitoring.md:26`

"Failed BullMQ jobs: not wired yet, treated as zero" means half of the AC-2 condition is missing, while `monitoring.md` says "no failed queue jobs". Fix the doc or implement it. Also:

- Kuma push monitors need a heartbeat interval. The doc gives none (queue about 120s, backup about 25h).
- `backup-cron.sh` appends `?status=…`, but Kuma's generated push URL already contains `?status=up&msg=OK&ping=`, so the final URL would have two `?`.
- A DB failure in `tick()` only logs. It should push `down` or the push should be wrapped so a hanging query does not stall the timer.

### 🟡 M11. Staging hygiene, `infra/caddy/Caddyfile.staging:61-65`, `infra/compose/compose.staging.yml:211,236`

- `staging.lawyerchess.club` (public site) has no `X-Robots-Tag: noindex` and will be indexed as a duplicate of production.
- GlitchTip DB password and secret key default to `glitchtip` and `change-me-glitchtip-secret`. A missing env line gives a known secret.
- The Kuma UI is public with only its own auth.
- Staging uses real Let's Encrypt, so it shares rate limits with production.

### 🟡 M12. GlitchTip stack details, `infra/compose/compose.production.yml:223-279`

- The Celery/broker Valkey uses `maxmemory 64mb` with `allkeys-lru`, which can evict queued tasks and lose events silently. Use `noeviction`, or accept loss and document it.
- `GLITCHTIP_DOMAIN` defaults to the internal hostname, so generated URLs and the DSN host are wrong.
- There is no route to the GlitchTip UI. `access.md` suggests an SSH tunnel to a container with no published port, which is awkward to do. The first DSN has to be created in the UI, which is not documented.
- No healthcheck or `depends_on: service_healthy` for `glitchtip-postgres`.
- Image tags only (`glitchtip:v4.2`, `uptime-kuma:1`).

### 🟡 M13. Log retention claim cannot be met, `infra/compose/compose.production.yml:3-7`, `docs/ops/monitoring.md:30`

`max-size 50m × max-file 40` is a size cap, not a time guarantee. A busy api rotates in days, and a quiet worker keeps months. NFR08 90 days is not verifiable. The worst case is about 2 GB per container across about 14 containers (about 28 GB), which is not in any disk plan or the 80% guard. Either ship logs to durable storage with time-based retention, or document the actual retention per service and size the disk.

### 🟡 M14. Restore script hygiene, `infra/scripts/restore.sh:5-30,86-93`

- Cleanup runs `rm -rf "$TMP_DIR"` on a data dir that Postgres chowned to uid 999 and set to 0700. A non-root operator (docker group) cannot delete it, so a full PII copy stays in `/tmp`. `docker compose down -v` does not remove bind mounts.
- The disk check is `df /`, not the volume that holds `/tmp` or the Docker data-root.
- It appends to `docs/ops/restore-log.md` in the checkout, so the production repo becomes dirty.
- `compose.restore-temp.yml` is created in the repo and referenced in `cleanup` before it exists.
- The `pg_isready` loop gives up silently after 2 minutes, which is shorter than a real recovery.

### 🟡 M15. Age gate edge cases, `infra/scripts/backup-age-gate.sh:30-52`

`wal-g backup-list` errors are discarded (`2>/dev/null || true`), so a credentials or network error shows as "no backups found". The timestamp comes from the last matching ISO string on the last line, which depends on the exact wal-g output format. Age is floored to whole hours, so 24h59m passes. The gate looks only at base backups, not at WAL continuity (`wal-g wal-verify`). Surface the real error, compare in seconds, and consider running `wal-verify`.

---

## Low

### 🟢 L1. Edge and deploy details

- `infra/caddy/Caddyfile.production:8` sets `max-age=31536000; includeSubDomains; preload` on every host. Preload is very hard to undo. Add it only when the customer commits to HTTPS for every subdomain.
- `X-Frame-Options "DENY"` is repeated on `admin.` (it is already in the snippet).
- 443/udp (HTTP/3) is not published. There is no `encode zstd gzip` and no `request_body max_size` on API routes.
- The `/api/healthz` and `/v1/*` blocks create separate upstream pools, doubling health probes.
- `deploy.sh` exports every variable from the env file (including the put-role S3 keys and bot token) to every child process.
- Ops scripts have no executable bit tracking on Windows checkouts; always invoke with `bash` (done in CI, check in docs).
- `compose.backup-smoke.yml` publishes MinIO on `19000` with a fixed root password, which is acceptable for CI, but it also runs on dev machines.

### 🟢 L2. Docs completeness

- `docs/ops/restore.md` does not mention that `wal-g` must be installed where `restore.sh` runs.
- `docs/ops/firewall.md` does not warn that Docker-published ports bypass UFW (relevant to H8).
- `docs/ops/load-results.md` and `docs/ops/restore-log.md` are templates with no filled result. The spec says feature 28 cannot be handed off without a recorded drill and k6 run.
- `docs/ops/monitoring.md` says `/api/healthz` goes to `/healthz`. The spec says `/ready`. Pick one and align them.

---

## Nits

- ⚪ `apps/server/src/infra/observability/drain.service.ts:17`: the 5s wait is hard-coded. Make it configurable, and keep it above Caddy's detection window.
- ⚪ `apps/server/src/infra/observability/glitchtip.filter.ts:60-63`: fake `frames` built from `filename: line.trim()` will group poorly in GlitchTip. Parse `at fn (file:line:col)`.
- ⚪ `apps/server/src/infra/observability/glitchtip.filter.ts:104-107`: `sanitizePath` keeps path params, so ids appear in tags.
- ⚪ `apps/server/src/infra/observability/queue-health.service.ts:42`: `new Date(rows[0].oldest)` on a raw value; use `mapWith` for a typed timestamp.
- ⚪ `infra/scripts/backup-age-gate.test.sh`: not wired to any CI job.
- ⚪ `infra/load/lib/initdata.js:12-20`: `user=` JSON is not URL-encoded. It works only because the server tolerates it; encode it like Telegram does.
- ⚪ `infra/postgres/docker-entrypoint-walg.sh:13`: `cp … || true` hides errors, and the target is unused.
- ⚪ `infra/scripts/chaos-api.sh:60-62`: the `docker compose kill … || docker kill $(…)` fallback with `|| true` hides a failed kill, so the test would "pass" without killing anything.

---

## Strengths

- Network isolation is right: only Caddy publishes 80/443, and Postgres, Valkey and GlitchTip live on the internal network.
- Backup and restore S3 credentials use distinct env vars. The age gate and restore script re-export the restore role over `AWS_*`, so the put credential does not leak into the gate. The age gate fails closed on parse or empty output.
- `resolveRequestId` is strict: UUID only, length-capped, with a fresh id otherwise. Caddy forwards and does not mint.
- Staging mirrors production's shape, with a separate WAL-G prefix and an explicit staging-only gate off switch.
- The GlitchTip stack is isolated, has `mem_limit`s and disabled open registration. Secrets in the production compose are required without defaults (`${VAR}`), unlike staging.
- `PostgresHealthIndicator` has a bounded timeout. `/ready` does not depend on Valkey, in line with the documented known limit.

## Test coverage

`configured`. Unit tests exist for request id, redaction, drain flag, GlitchTip DSN parsing and queue health, and they cover their happy paths. Not covered:

- Shutdown ordering (H4): the test sets the flag directly and never exercises Nest's close sequence.
- Middleware wiring: the request-id test calls `resolveRequestId` only, so "every response, including errors" is untested.
- PII in the exception filter (H7).
- All shell and infra behaviour: `backup-age-gate.test.sh` and the workflow stubs are `grep` checks for strings, so they verify the files mention the words in the spec, not that they work (H1, H3, C1, C2).
- The MinIO smoke test cannot run in CI (H11) and does not restore.
- The k6 scripts have no assertions that can fail the run on correctness (H10).

Recommended before merge: fix C1–C3 and H1–H5, then record a real restore drill and a real k6 run in `docs/ops/`.
