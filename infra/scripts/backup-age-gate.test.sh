#!/usr/bin/env bash
# Dry contract checks for age gate / migrate / deploy (no wal-g required).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

grep -q 'BACKUP_MAX_AGE_HOURS' "$ROOT/infra/scripts/backup-age-gate.sh"
grep -q 'WALG_RESTORE_S3' "$ROOT/infra/scripts/backup-age-gate.sh"
grep -q 'empty schema' "$ROOT/infra/scripts/backup-age-gate.sh"
grep -q 'pg_advisory_lock' "$ROOT/apps/server/src/db/migrate.ts"
grep -q '300_000' "$ROOT/apps/server/src/db/migrate.ts"
grep -q 'dist/db/migrate.js' "$ROOT/infra/scripts/migrate.sh"
grep -q 'restart: unless-stopped' "$ROOT/infra/compose/compose.production.yml"
grep -q 'PGHOST: postgres' "$ROOT/infra/compose/compose.production.yml"
grep -q 'lb_try_duration' "$ROOT/infra/caddy/Caddyfile.production"
grep -q 'beginDrain' "$ROOT/apps/server/src/main.api.ts"
grep -q 'previous_digest' "$ROOT/infra/scripts/deploy.sh"
grep -q 'api-1' "$ROOT/infra/compose/compose.production.yml"
grep -q 'api-2' "$ROOT/infra/compose/compose.production.yml"
grep -q 'worker-1' "$ROOT/infra/compose/compose.production.yml"
grep -q 'uptime-kuma' "$ROOT/infra/compose/compose.staging.yml"
grep -q 'healthz' "$ROOT/infra/caddy/Caddyfile.production"
grep -q 'PASS: chaos-api' "$ROOT/infra/scripts/chaos-api.sh"

echo "ops script contracts ok"
