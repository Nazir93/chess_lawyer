#!/usr/bin/env bash
# Restore drill: backup-fetch LATEST + recovery + asserting spot checks + RTO log (AC-1).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOG="${RESTORE_LOG:-$ROOT/docs/ops/restore-log.md}"
DISK_PCT="$(df -P / | awk 'NR==2{gsub(/%/,"",$5); print $5}')"
if [ "${DISK_PCT:-0}" -ge 80 ]; then
  echo "disk ${DISK_PCT}% full; refuse restore drill" >&2
  exit 1
fi

export AWS_ACCESS_KEY_ID="${WALG_RESTORE_S3_ACCESS_KEY:?}"
export AWS_SECRET_ACCESS_KEY="${WALG_RESTORE_S3_SECRET_KEY:?}"
export AWS_REGION="${WALG_S3_REGION:-ru-central1}"
export WALG_S3_PREFIX="${WALG_S3_PREFIX:?}"
export WALG_LIBSODIUM_KEY="${WALG_LIBSODIUM_KEY:?}"
if [ -n "${WALG_S3_ENDPOINT:-}" ]; then
  export AWS_ENDPOINT="$WALG_S3_ENDPOINT"
  export AWS_S3_FORCE_PATH_STYLE="${AWS_S3_FORCE_PATH_STYLE:-true}"
fi

START="$(date -u +%s)"
TMP_DIR="$(mktemp -d /tmp/lcc-restore.XXXXXX)"
COMPOSE_PROJECT="lcc-restore-$$"
COMPOSE_FILE="${TMP_DIR}/compose.restore-temp.yml"
RESULT="fail"
cleanup() {
  docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" down -v --remove-orphans 2>/dev/null || true
  {
    echo ""
    echo "## $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo ""
    echo "- RTO minutes: $(( ($(date -u +%s) - START) / 60 ))"
    echo "- Result: ${RESULT}"
    echo "- Operator: ${USER:-unknown}"
  } >>"$LOG"
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

mkdir -p "$TMP_DIR/pgdata"
echo "fetching LATEST into $TMP_DIR"
# Prefer wal-g from the postgres image when host has none
if command -v wal-g >/dev/null 2>&1; then
  wal-g backup-fetch "$TMP_DIR/pgdata" LATEST
else
  docker run --rm \
    -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_REGION \
    -e WALG_S3_PREFIX -e WALG_LIBSODIUM_KEY \
    -e AWS_ENDPOINT="${AWS_ENDPOINT:-}" \
    -e AWS_S3_FORCE_PATH_STYLE="${AWS_S3_FORCE_PATH_STYLE:-}" \
    -v "$TMP_DIR/pgdata:/restore" \
    lcc-backup-smoke-postgres:latest \
    wal-g backup-fetch /restore LATEST
fi

# Recovery config: replay WAL, never archive into production prefix
touch "$TMP_DIR/pgdata/recovery.signal"
cat >"$TMP_DIR/pgdata/postgresql.auto.conf" <<'AUTO'
archive_mode = off
restore_command = 'false'
AUTO

cat >"$COMPOSE_FILE" <<EOF
name: ${COMPOSE_PROJECT}
services:
  postgres-restore:
    image: lcc-backup-smoke-postgres:latest
    environment:
      POSTGRES_USER: lcc
      POSTGRES_PASSWORD: lcc
      POSTGRES_DB: lcc
      PGDATA: /var/lib/postgresql/data/pgdata
      # Restore credentials only if WAL fetch is needed later
      AWS_ACCESS_KEY_ID: ${AWS_ACCESS_KEY_ID}
      AWS_SECRET_ACCESS_KEY: ${AWS_SECRET_ACCESS_KEY}
      AWS_REGION: ${AWS_REGION}
      WALG_S3_PREFIX: ${WALG_S3_PREFIX}
      WALG_LIBSODIUM_KEY: ${WALG_LIBSODIUM_KEY}
    volumes:
      - ${TMP_DIR}/pgdata:/var/lib/postgresql/data/pgdata
    # Bind to loopback only (do not publish on all interfaces)
    ports:
      - "127.0.0.1:55432:5432"
    command: ["postgres", "-c", "listen_addresses=*", "-c", "archive_mode=off"]
  api-restore:
    image: ${LCC_API_IMAGE:?set LCC_API_IMAGE}
    environment:
      APP_ENV: local
      NODE_ENV: production
      PORT: 3000
      ROLE: api
      DATABASE_URL: postgresql://lcc:lcc@postgres-restore:5432/lcc
      VALKEY_URL: redis://127.0.0.1:9
      DEV_SESSION_ISSUER: "1"
      SESSION_COOKIE_SECURE: "0"
      TELEGRAM_BOT_TOKEN: "0:restore-drill"
      MFA_ENCRYPTION_KEY: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
      INVITE_CODE_PEPPER: restore-drill
      CARD_QR_SECRET: restore-drill
    depends_on:
      - postgres-restore
EOF

docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" up -d postgres-restore

echo "waiting for postgres (not in recovery)"
ready=0
for i in $(seq 1 90); do
  if docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" exec -T postgres-restore \
    psql -U lcc -d lcc -tAc "SELECT pg_is_in_recovery()" 2>/dev/null | grep -qx f; then
    ready=1
    break
  fi
  sleep 2
done
if [ "$ready" != "1" ]; then
  echo "postgres did not leave recovery / never became ready" >&2
  exit 1
fi

echo "spot checks (must be non-empty and fresh)"
docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" exec -T postgres-restore \
  psql -U lcc -d lcc -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM memberships) = 0 THEN
    RAISE EXCEPTION 'memberships empty';
  END IF;
  IF (SELECT COUNT(*) FROM events) = 0 THEN
    RAISE EXCEPTION 'events empty';
  END IF;
  IF (SELECT COUNT(*) FROM event_registrations) = 0 THEN
    RAISE EXCEPTION 'event_registrations empty';
  END IF;
  IF (SELECT COUNT(*) FROM audit_logs) = 0 THEN
    RAISE EXCEPTION 'audit_logs empty';
  END IF;
  IF (SELECT MAX(created_at) FROM audit_logs) < now() - interval '24 hours' THEN
    RAISE EXCEPTION 'audit_logs max(created_at) older than 24h';
  END IF;
  IF (SELECT MAX(created_at) FROM memberships) < now() - interval '24 hours'
     AND (SELECT MAX(created_at) FROM events) < now() - interval '24 hours' THEN
    RAISE EXCEPTION 'memberships and events both stale (>24h)';
  END IF;
END $$;
SQL

echo "api /ready against restored DB"
docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" up -d api-restore
api_ok=0
for i in $(seq 1 60); do
  if docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" exec -T api-restore \
    node -e "fetch('http://127.0.0.1:3000/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
    api_ok=1
    break
  fi
  sleep 2
done
if [ "$api_ok" != "1" ]; then
  echo "api /ready against restore failed" >&2
  exit 1
fi

RESULT="pass"
echo "restore drill ok; logged to $LOG"
