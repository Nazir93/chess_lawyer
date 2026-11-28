# Restore runbook (NFR07)

Target: RTO ≤ 4 hours, RPO ≤ 24 hours (WAL archive timeout 300s keeps RPO in minutes when continuous archiving works).

## Cadence

- Monthly drill
- After every Postgres major upgrade
- Before feature 28 handoff

Refuse the drill if host disk ≥ 80% full.

## Prerequisites

- Restore S3 credentials (`WALG_RESTORE_S3_*`)
- `WALG_LIBSODIUM_KEY` (SOPS + offline customer copy)
- `WALG_S3_PREFIX`
- Free disk for a full base + WAL

## Steps

```bash
export WALG_RESTORE_S3_ACCESS_KEY=…
export WALG_RESTORE_S3_SECRET_KEY=…
export WALG_S3_PREFIX=…
export WALG_LIBSODIUM_KEY=…
# optional: WALG_S3_ENDPOINT for S3-compatible RF providers
bash infra/scripts/restore.sh
```

The script:

1. Checks disk
2. `wal-g backup-fetch LATEST` into a temp directory
3. Starts a temporary Postgres
4. Asserts non-empty `memberships`, `events`, `event_registrations`, `audit_logs` and `max(created_at)` within 24h on `audit_logs`
5. Appends RTO minutes to [restore-log.md](./restore-log.md)
6. Destroys temp containers

Production data is never copied to staging. Drills run on the production VPS (or an isolated restore host) and are deleted afterwards.

## Sev1

If the drill fails, treat as Sev1: do not ship until fixed.
