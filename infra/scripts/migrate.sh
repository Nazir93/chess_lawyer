#!/usr/bin/env bash
# Forward-only migrations. Advisory lock lives inside migrate.ts on the same
# connection (AC-4). Prefer running via the deployed API image on the compose network.
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-$(cd "$(dirname "$0")/.." && pwd)/compose/compose.production.yml}"
DATABASE_MIGRATION_URL="${DATABASE_MIGRATION_URL:?}"
LCC_API_IMAGE="${LCC_API_IMAGE:?set LCC_API_IMAGE to the digest being deployed}"

echo "migrate via ${LCC_API_IMAGE} (lock inside dist/db/migrate.js)"
docker compose -f "$COMPOSE_FILE" run --rm --no-deps \
  -e DATABASE_URL="$DATABASE_MIGRATION_URL" \
  -e PRIVACY_OPERATOR_PLACEHOLDER="${PRIVACY_OPERATOR_PLACEHOLDER:-Асланов Назир Имамудинович}" \
  api-1 \
  node dist/db/migrate.js

echo "migrate ok"
