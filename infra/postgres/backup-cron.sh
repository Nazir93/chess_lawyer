#!/bin/bash
# Daily base backup at 03:00 MSK (AC-1) + Uptime Kuma push (AC-2).
set -euo pipefail

MSK_HOUR=$(TZ=Europe/Moscow date +%H)
MSK_MIN=$(TZ=Europe/Moscow date +%M)

# Intended to run every minute from the backup sidecar; act only at 03:00 MSK.
if [ "$MSK_HOUR" != "03" ] || [ "$MSK_MIN" != "00" ]; then
  exit 0
fi

LOCK=/tmp/lcc-backup.lock
exec 9>"$LOCK"
if ! flock -n 9; then
  echo "backup already running" >&2
  exit 0
fi

set +e
wal-g backup-push "$PGDATA"
status=$?
set -e

if [ -n "${UPTIME_KUMA_PUSH_URL_BACKUP:-}" ]; then
  if [ "$status" -eq 0 ]; then
    curl -fsS "${UPTIME_KUMA_PUSH_URL_BACKUP}?status=up&msg=backup-ok" || true
  else
    curl -fsS "${UPTIME_KUMA_PUSH_URL_BACKUP}?status=down&msg=backup-fail" || true
  fi
fi

exit "$status"
