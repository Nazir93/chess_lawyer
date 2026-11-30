#!/usr/bin/env bash
# Fail closed when the newest base backup is older than BACKUP_MAX_AGE_HOURS (AC-1, AC-4).
set -euo pipefail

BACKUP_MAX_AGE_HOURS="${BACKUP_MAX_AGE_HOURS:-24}"
BACKUP_GATE="${BACKUP_GATE:-on}"
APP_ENV="${APP_ENV:-production}"
COMPOSE_FILE="${COMPOSE_FILE:-$(cd "$(dirname "$0")/.." && pwd)/compose/compose.production.yml}"

if [ "${1:-}" = "--bootstrap" ]; then
  echo "bootstrap: checking schema is empty"
  DATABASE_MIGRATION_URL="${DATABASE_MIGRATION_URL:?}"
  tables="$(docker compose -f "$COMPOSE_FILE" run --rm --no-deps \
    -e PGPASSWORD \
    postgres \
    psql "$DATABASE_MIGRATION_URL" -tAc "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';" \
    | tr -d '[:space:]')"
  if [ "${tables:-1}" != "0" ]; then
    echo "bootstrap refused: public schema has ${tables} tables" >&2
    exit 1
  fi
  echo "bootstrap ok (empty schema)"
  exit 0
fi

if [ "$BACKUP_GATE" = "off" ]; then
  if [ "$APP_ENV" != "staging" ] && [ "$APP_ENV" != "local" ]; then
    echo "BACKUP_GATE=off refused when APP_ENV=${APP_ENV} (staging/local only)" >&2
    exit 1
  fi
  echo "BACKUP_GATE=off: skipping age gate (staging/local)"
  exit 0
fi

export AWS_ACCESS_KEY_ID="${WALG_RESTORE_S3_ACCESS_KEY:?}"
export AWS_SECRET_ACCESS_KEY="${WALG_RESTORE_S3_SECRET_KEY:?}"
export AWS_REGION="${WALG_S3_REGION:-ru-central1}"
export WALG_S3_PREFIX="${WALG_S3_PREFIX:?}"
if [ -n "${WALG_S3_ENDPOINT:-}" ]; then
  export AWS_ENDPOINT="$WALG_S3_ENDPOINT"
  export AWS_S3_FORCE_PATH_STYLE="${AWS_S3_FORCE_PATH_STYLE:-true}"
fi
export WALG_LIBSODIUM_KEY="${WALG_LIBSODIUM_KEY:?}"

run_walg() {
  if command -v wal-g >/dev/null 2>&1; then
    wal-g "$@"
  else
    docker compose -f "$COMPOSE_FILE" run --rm --no-deps \
      -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_REGION \
      -e WALG_S3_PREFIX -e WALG_LIBSODIUM_KEY \
      -e AWS_ENDPOINT="${AWS_ENDPOINT:-}" \
      -e AWS_S3_FORCE_PATH_STYLE="${AWS_S3_FORCE_PATH_STYLE:-}" \
      postgres wal-g "$@"
  fi
}

list_out="$(run_walg backup-list 2>/dev/null || true)"
if [ -z "$list_out" ]; then
  echo "age gate: no backups found" >&2
  exit 1
fi

last_line="$(echo "$list_out" | awk 'NR>1 && NF {line=$0} END{print line}')"
if [ -z "$last_line" ]; then
  echo "age gate: could not parse backup-list" >&2
  exit 1
fi

ts="$(echo "$last_line" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z?' | tail -n1 || true)"
if [ -z "$ts" ]; then
  echo "age gate: no timestamp in: $last_line" >&2
  exit 1
fi

backup_epoch="$(date -u -d "$ts" +%s 2>/dev/null || date -u -j -f "%Y-%m-%dT%H:%M:%S" "${ts%Z}" +%s)"
now_epoch="$(date -u +%s)"
age_hours=$(( (now_epoch - backup_epoch) / 3600 ))

echo "newest backup age: ${age_hours}h (limit ${BACKUP_MAX_AGE_HOURS}h, UTC)"
if [ "$age_hours" -gt "$BACKUP_MAX_AGE_HOURS" ]; then
  echo "age gate failed" >&2
  exit 1
fi
