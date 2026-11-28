# 0031. Эксплуатация: бэкапы, мониторинг, нагрузка и стенды

**Date**: 2026-11-28
**Status**: Accepted

## Summary

Закрываем производственный контур из спеки 0001 и NFR07/NFR11–NFR14: ежедневные WAL-G копии PostgreSQL в S3 в РФ с проверенным восстановлением, GlitchTip и Uptime Kuma с алертами в Telegram, staging compose как у production, выкат по digest с 2×api и 2×worker (NFR12), сценарии k6 под NFR02/NFR13, TLS и hardening Caddy, runbook и чек лист устройств. Реальный VPS провайдер (Q17) остаётся Assumed до выбора заказчика: артефакты переносимы.

## Requirements

**User stories**:

- Как оператор, я ежедневно получаю свежую копию БД и умею восстановить её за ≤4 часа с потерей ≤24 ч (NFR07).
- Как суперадминистратор, я вижу падения API/сайта и ошибки приложения с алертом в чат, без утечки ПДн в логах (NFR08).
- Как заказчик, я поднимаю staging тем же способом, что production (NFR11), и выкат не валит вход и запись при падении одного процесса (NFR12).
- Как инженер, я подтверждаю запас по нагрузке k6 (NFR02, NFR13) и документирую ручную проверку клиентов (NFR05).

**Acceptance criteria**:

- **AC-1 (Backups / NFR07)**: Custom `postgres:17` image includes pinned `wal-g`. Postgres has `archive_mode=on`, `archive_command='wal-g wal-push %p'`, `archive_timeout=300s` (RPO measured in minutes). Daily `backup-push` at **03:00 MSK** (cron in postgres or dedicated job container). Retention: **S3 lifecycle** keeps 7 daily base backups + needed WAL (no `wal-g delete` with backup keys). Three S3 roles documented in `docs/ops/secrets.md`: (1) backup put+list no delete → `WALG_S3_*`; (2) restore/gate get+list → `WALG_RESTORE_S3_*`; (3) lifecycle on bucket. `WALG_LIBSODIUM_KEY` in SOPS plus offline customer copy noted in `restore.md`. `infra/scripts/restore.sh`: `backup-fetch LATEST` + WAL replay into temp Postgres; one-off `api` against it must get `/ready` 200; assert non-empty `memberships`, `events`, `event_registrations`, `audit_logs` and `max(created_at)` within 24h; write elapsed RTO to `docs/ops/restore-log.md`; destroy temp containers. Drill cadence: monthly, after Postgres major upgrade, before feature 28 handoff. Disk guard: refuse drill if host disk ≥80% full. CI smoke: MinIO in test compose → backup-push → backup-fetch → same checks (not a logical SQL dump). Deploy age gate uses restore credentials, `BACKUP_MAX_AGE_HOURS=24` (UTC), fail closed; `--bootstrap` only when app schema empty; staging may set `BACKUP_GATE=off` with separate prefix.
- **AC-2 (Observability / NFR08)**: Every HTTP response (including errors) sets `X-Request-Id`: accept incoming UUID (≤36 chars) else `crypto.randomUUID()`; Caddy forwards header, does not mint one. Structured JSON logs with redaction keys: `authorization`, `cookie`, `set-cookie`, `x-telegram-bot-api-secret-token`, `initData`, `hash`, `phone`, `username`, `totp*`, `password`, `*token*`, `*secret*`, `dsn`. **Server** `GLITCHTIP_DSN` only in MVP (no public browser DSN; client envelope via Caddy is Follow-up). GlitchTip stack: own small Postgres+Valkey+worker with `mem_limit`, **outside** WAL-G app backups, internal Docker network only. Uptime Kuma on staging VPS: monitors production HTTPS for `app.`/`admin.`/`site` **and** a public `GET /api/healthz` that Caddy proxies to internal `/ready` (empty body) so API down is visible; interval 60s, retries 2; alerts via **separate ops Telegram bot** (not club bot) to admin chat; config steps in `docs/ops/monitoring.md`. Push URLs: backup cron pushes after successful `backup-push`; worker job every 60s pushes queue health (oldest unpublished outbox &lt; 5 min and zero failed jobs → up, else down). Log retention now: Docker `local` driver size rotation approximating 90 days (NFR08), documented in monitoring.md.
- **AC-3 (Topology / NFR12)**: `compose.production.yml`: Caddy, `api-1`, `api-2`, `worker-1`, `worker-2`, Postgres (wal-g image), Valkey, GlitchTip (+ its DB/cache), backup cron. `compose.staging.yml`: one api/worker + Uptime Kuma; same shape otherwise. Caddy health: `health_uri /ready`, interval 2s, fails 2. On SIGTERM api returns 503 on `/ready`, waits 5s, then close; `stop_grace_period` 30s api / 60s worker. `infra/scripts/chaos-api.sh`: `docker kill api-1` while looping auth+register; pass = no unexpected non-2xx/409 beyond one drained request. Note: Valkey-down fail-closed rate limits (0001) can block register; document under ops known limits (not changed here).
- **AC-4 (Deploy / NFR11 + NFR14)**: `deploy.sh`: `IMAGE_DIGEST` from env file; pull by digest (GHCR or RF registry Assumed until Q17); backup age gate; `migrate.sh` with `pg_advisory_lock` constant + 5 min timeout (migration user `DATABASE_MIGRATION_URL`); rolling api-1 then api-2 (60s `/ready` each), then workers; store previous digest in `/opt/lcc/state/previous_digest`; rollback both apis to previous digest on failure (expand-only migrations per 0001). Staging auto / production manual confirm via Actions or documented SSH. SOPS decrypt to tmpfs mode 0600; age key path on VPS documented. `docs/ops/secrets.md` (rotation bot token + SESSION_SECRET) and `docs/ops/access.md` (SSH, docker group = root warning, S3 roles, GlitchTip/Kuma admins, registry, SOPS recipients, revocation).
- **AC-5 (Load / NFR02 / NFR13)**: `infra/load/` k6 scripts on **staging only**: VUs sign initData with staging bot token (no new test-login endpoint); N fictional members seeded; staging rate limits set high enough for the test or documented override. (1) mixed reads weighted list, 100 VUs, duration recorded, p95 ≤800 ms; (2) register peak e.g. 300 VUs vs capacity 20 with Idempotency-Key, post-run count ≤ capacity; (3) **200 concurrent VUs** p95 ≤800 ms (NFR13, not a smoke). Results template `docs/ops/load-results.md`. CI: `workflow_dispatch` / nightly, not every PR.
- **AC-6 (TLS / edge)**: Caddyfiles staging+production: HTTPS, HSTS, security headers from 0001; hosts `app.`/`admin.`/`site` and `staging.*` until Q21; CSP **report-only without report-uri** in MVP; firewall doc 80/443/SSH only.
- **AC-7 (Device / NFR05 checklist)**: `docs/ops/client-matrix.md` for Telegram iOS/Android/Desktop + installed PWA iOS/Android (install, login, home, register); filled manually before handoff (feature 28).

## Decision

**Chosen option**: Option 2: Full Ops package as deferred by spec 0001 (WAL-G in Postgres image + GlitchTip + Uptime Kuma + dual api/worker compose + digest deploy + k6 + runbooks). No new app domain modules; infra + thin observability middleware in `api`.

**Assumed** (cross-check closed):

- Q17 VPS/S3 provider still chosen by customer; compose uses S3-compatible env; registry GHCR or RF equivalent.
- Q31 single production VPS for MVP (server or same-provider S3+VPS failure = full outage until restore; optional second-provider copy is Follow-up).
- Domains from Q21 placeholders until customer confirms.
- Load full NFR runs on staging/hardware, not every PR.
- `@nestjs/observe` stays off; GlitchTip self-hosted; **no** public `VITE_GLITCHTIP_DSN` in MVP.
- Client GlitchTip via Caddy envelope and A11 last-backup widget are Follow-up.
- RequestId propagation into outbox metadata is optional Follow-up (logs correlate via HTTP only in MVP).

**Implementation skills**: `nestjs-production` (`.agents/skills/nestjs-production/`) · `check` / `develop` workflow

## Rationale

Обоснование и варианты: см. [rationale.md](./rationale.md). Cross-check PASS_WITH_GAPS (2026-11-28): S3 roles, WAL in Postgres image, restore drill, GlitchTip isolation, public healthz, k6 auth, deploy digests applied above.

## Feature design

### Data model sketch

| Change        | Detail                                             |
| ------------- | -------------------------------------------------- |
| App DB schema | none (physical WAL-G backups)                      |
| GlitchTip     | separate Postgres/Valkey volumes, not in app WAL-G |

### State transitions

Deploy: previous digest → pulling → migrating → api-1 ready → api-2 ready → workers → healthy | rollback.

Backup: scheduled → uploaded (+ push uptime) → verified (restore drill) | failed (alert).

### API surface

| Endpoint       | Method | Key inputs | Key outputs        | Auth                        | Key errors        |
| -------------- | ------ | ---------- | ------------------ | --------------------------- | ----------------- |
| `/live`        | GET    | —          | `{ status: "ok" }` | internal only               | —                 |
| `/ready`       | GET    | —          | ok / 503           | internal only               | 503 postgres down |
| `/api/healthz` | GET    | —          | empty 200/503      | public via Caddy → `/ready` | 503               |
| (all `/v1/*`)  | *      | —          | `X-Request-Id`     | existing                    | unchanged         |

### Value sourcing

| Action                | Value       | Source                                                                              |
| --------------------- | ----------- | ----------------------------------------------------------------------------------- |
| Request id            | UUID string | Incoming `X-Request-Id` if valid UUID ≤36 chars, else `crypto.randomUUID()`         |
| Backup age gate       | boolean     | List with `WALG_RESTORE_S3_*`; last backup time vs `now−BACKUP_MAX_AGE_HOURS` (UTC) |
| Bootstrap gate bypass | flag        | `--bootstrap` + empty schema check                                                  |
| Restore RTO           | minutes     | Wall clock in `restore-log.md`                                                      |
| Spot check freshness  | timestamps  | `max(created_at)` on named tables                                                   |
| GlitchTip events      | errors      | Nest filter + server DSN only                                                       |
| Uptime HTTPS          | up/down     | Kuma probes to public hosts + `/api/healthz`                                        |
| Backup push           | up/down     | Cron after `backup-push` success/fail                                               |
| Queue push            | up/down     | Worker: oldest unpublished outbox age + failed job count                            |
| k6 auth               | initData    | Staging bot token HMAC in k6 setup                                                  |
| k6 capacity assert    | int         | Admin/API count of registrations after peak                                         |
| Image rollback        | digest      | `/opt/lcc/state/previous_digest`                                                    |
| Migrate lock          | bigint      | Fixed `pg_advisory_lock` constant in `migrate.sh`                                   |

### Module edges

| Edge                      | Why                                         |
| ------------------------- | ------------------------------------------- |
| `api` middleware          | request id + redacted logs + SIGTERM drain  |
| `health`                  | `/live` `/ready`; Caddy maps `/api/healthz` |
| `worker`                  | optional queue lag push job                 |
| `infra/*` + `docs/ops/*`  | compose, Caddy, WAL-G, deploy, k6, runbooks |
| no new Nest domain module | —                                           |

### Key invariants

- Production data never copied to staging.
- Backup put key cannot delete objects; restore/gate uses separate keys; lifecycle owns retention.
- Logs/GlitchTip never include initData, cookies, phone, telegram username, TOTP secrets.
- Deploy refuses without fresh backup unless `--bootstrap` on empty schema.
- Single api process failure does not make auth/register unavailable (AC-3).
- Same-provider S3+VPS risk stated next to Q31.

### Security model

- SOPS+age; tmpfs decrypted env; access.md least privilege (NFR14).
- GlitchTip/Postgres/Valkey not on public ports; only Caddy publishes 80/443.
- Ops Telegram bot distinct from club bot.
- Firewall: 80, 443, SSH only.

### Configuration required

- `WALG_S3_PREFIX`, `WALG_S3_ACCESS_KEY`, `WALG_S3_SECRET_KEY`, `WALG_RESTORE_S3_ACCESS_KEY`, `WALG_RESTORE_S3_SECRET_KEY`, `WALG_LIBSODIUM_KEY`
- `BACKUP_MAX_AGE_HOURS` (default 24), `BACKUP_GATE` (`on`/`off`)
- `GLITCHTIP_DSN` (server)
- `UPTIME_KUMA_PUSH_URL_BACKUP`, `UPTIME_KUMA_PUSH_URL_QUEUE`
- `DATABASE_MIGRATION_URL`, `IMAGE_DIGEST`, registry pull credentials
- Ops bot token / chat id for Kuma (documented, not in app env necessarily)

### Failure & edge cases

- Backup upload fails → push down + alert; next deploy blocked by age gate.
- First production deploy → `--bootstrap` once.
- Restore drill fails → Sev1; no ship until fixed.
- GlitchTip down → app continues; logs only.
- Valkey down → `/ready` 200; rate limits fail closed (known limit vs NFR12).
- Disk ≥80% → restore drill aborts.
- Migration mid-failure → no auto down-migrate; fix-forward; rollback code digest only if expand-safe.

### Critical tests

| Scenario                                               | AC         |
| ------------------------------------------------------ | ---------- |
| Request id on 200 and 5xx; redaction unit test         | AC-2       |
| `/ready` 503 when DB down; `/live` ok                  | AC-2, AC-3 |
| deploy dry-run fails when backup older than threshold  | AC-1, AC-4 |
| MinIO backup-push → fetch → table checks exit 0        | AC-1       |
| compose.production has api-1 and api-2                 | AC-3       |
| chaos-api.sh script exists and documents pass criteria | AC-3       |
| k6 register peak assert capacity                       | AC-5       |
| migrate.sh references advisory lock + 5m timeout       | AC-4       |

Test signal: `configured` (unit + MinIO restore smoke); full NFR k6 on staging dispatch.

## Build plan

Approach: **Tracer Bullet**.

1. Request id + log redaction + SIGTERM `/ready` 503 drain → AC-2, AC-3
2. Compose staging/production + Caddy (`/api/healthz`, dual api, GlitchTip isolated stack, log rotation) → AC-2, AC-3, AC-6
3. Postgres wal-g image + archive_command + daily backup + restore.sh/md/log + MinIO CI smoke + age gate helper → AC-1
4. deploy.sh / migrate.sh / previous_digest / secrets.md / access.md + CI digest stub → AC-4
5. Worker/cron uptime pushes + monitoring.md + Kuma on staging compose → AC-2
6. k6 scripts + load-results template + chaos-api.sh → AC-3, AC-5
7. client-matrix.md; typecheck/depcruise → AC-7

## Consequences

- Club can operate with known RPO/RTO, visible API outages, and process-level HA on one VPS.
- Feature 28 can cite real ops docs.
- Still blocked on customer Q17 for live S3/VPS; scripts target S3-compatible endpoints.
- Same-provider backup+compute risk remains (Q31); second copy is Follow-up.

## Follow-up

- A11 live «last backup» widget.
- Optional Caddy-proxied GlitchTip envelope for admin/web (`sendDefaultPii: false`).
- RequestId on outbox/job metadata.
- Second-provider backup copy; second production VPS if Q31 overturned.
- CI nightly k6 once staging hardware exists.
- Confirm Q17/Q21 with customer.

## Related specs

- [0001](../0001-stack-and-architecture/index.md) (deferred AC-6/7/8, topology)
- [0002](../0002-data-model/index.md)
- [0030](../0030-audit-settings-export/index.md) (A11 backup note)
