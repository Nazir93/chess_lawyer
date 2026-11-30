#!/usr/bin/env bash
# Digest deploy with backup age gate and rolling api restart (AC-4).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-$ROOT/infra/compose/compose.production.yml}"
STATE_DIR="${STATE_DIR:-/opt/lcc/state}"
ENV_FILE="${ENV_FILE:-/opt/lcc/env/production.env}"
LOCK_FILE="${STATE_DIR}/deploy.lock"
BOOTSTRAP_FLAG=""
if [ "${1:-}" = "--bootstrap" ]; then
  BOOTSTRAP_FLAG="--bootstrap"
fi

mkdir -p "$STATE_DIR"
exec 8>"$LOCK_FILE"
if ! flock -n 8; then
  echo "another deploy holds $LOCK_FILE" >&2
  exit 1
fi

# Load env without evaluating as shell beyond KEY=VALUE assignments
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

IMAGE_DIGEST="${IMAGE_DIGEST:?set IMAGE_DIGEST in env file or environment}"
if ! echo "$IMAGE_DIGEST" | grep -Eq '^sha256:[0-9a-f]{64}$'; then
  echo "IMAGE_DIGEST must look like sha256:<64 hex>" >&2
  exit 1
fi

REGISTRY_IMAGE="${REGISTRY_IMAGE:?set REGISTRY_IMAGE e.g. ghcr.io/org/lcc-api}"
LCC_API_IMAGE="${REGISTRY_IMAGE}@${IMAGE_DIGEST}"
LCC_WEB_IMAGE="${LCC_WEB_IMAGE:?set LCC_WEB_IMAGE to web image@digest}"
LCC_ADMIN_IMAGE="${LCC_ADMIN_IMAGE:?set LCC_ADMIN_IMAGE to admin image@digest}"
LCC_SITE_IMAGE="${LCC_SITE_IMAGE:?set LCC_SITE_IMAGE to site image@digest}"

export LCC_API_IMAGE LCC_WEB_IMAGE LCC_ADMIN_IMAGE LCC_SITE_IMAGE COMPOSE_FILE APP_ENV="${APP_ENV:-production}"

PREVIOUS=""
if [ -f "$STATE_DIR/previous_digest" ]; then
  PREVIOUS="$(cat "$STATE_DIR/previous_digest")"
fi
echo "$IMAGE_DIGEST" >"$STATE_DIR/deploying_digest"

echo "pulling images"
docker pull "$LCC_API_IMAGE"
docker pull "$LCC_WEB_IMAGE"
docker pull "$LCC_ADMIN_IMAGE"
docker pull "$LCC_SITE_IMAGE"

echo "backup age gate"
bash "$ROOT/infra/scripts/backup-age-gate.sh" $BOOTSTRAP_FLAG

echo "migrate"
bash "$ROOT/infra/scripts/migrate.sh"

wait_ready() {
  local name=$1
  local i=0
  while [ "$i" -lt 60 ]; do
    if docker compose -f "$COMPOSE_FILE" exec -T "$name" \
      node -e "fetch('http://127.0.0.1:3000/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
      echo "$name ready"
      return 0
    fi
    i=$((i + 1))
    sleep 1
  done
  echo "$name failed /ready within 60s" >&2
  return 1
}

rollback() {
  echo "rollback to previous digest: ${PREVIOUS:-none}" >&2
  if [ -z "$PREVIOUS" ]; then
    echo "no previous digest; manual recovery required" >&2
    exit 1
  fi
  export LCC_API_IMAGE="${REGISTRY_IMAGE}@${PREVIOUS}"
  docker compose -f "$COMPOSE_FILE" up -d api-1 api-2
  wait_ready api-1 || true
  wait_ready api-2 || true
  exit 1
}

trap 'rollback' ERR

echo "rolling api-1"
docker compose -f "$COMPOSE_FILE" up -d --no-deps api-1
wait_ready api-1

echo "rolling api-2"
docker compose -f "$COMPOSE_FILE" up -d --no-deps api-2
wait_ready api-2

echo "rolling workers"
docker compose -f "$COMPOSE_FILE" up -d --no-deps worker-1 worker-2

echo "rolling frontends"
docker compose -f "$COMPOSE_FILE" up -d --no-deps web admin site

echo "$IMAGE_DIGEST" >"$STATE_DIR/previous_digest"
trap - ERR
echo "deploy ok ${IMAGE_DIGEST}"
