#!/bin/bash
set -euo pipefail
# Enable WAL archiving on first init (spec 0031 AC-1).
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
ALTER SYSTEM SET archive_mode = on;
ALTER SYSTEM SET archive_command = 'wal-g wal-push %p';
ALTER SYSTEM SET archive_timeout = 300;
ALTER SYSTEM SET wal_level = replica;
SQL
# conf.d copy as a second path for operators inspecting the data dir
CONF_DIR="${PGDATA}/conf.d"
mkdir -p "$CONF_DIR"
cp /etc/postgresql/conf.d/walg.conf "$CONF_DIR/walg.conf" || true
