#!/usr/bin/env bash
# Rebuild and recreate staging public site image with lawyerchess.com PUBLIC_* bake-in.
# Prevents DEF-003 (localhost canonical / API / app links in static HTML).
#
# Run on the staging VPS from a checkout of the monorepo (typically /opt/lcc/repo):
#   bash infra/scripts/rebuild-staging-site.sh
#
# Env overrides (optional):
#   REPO_DIR          default /opt/lcc/repo
#   ENV_FILE          default /opt/lcc/env/staging.sslip.env
#   COMPOSE_PROJECT   default lcc-staging-sslip
#   COMPOSE_FILE      default infra/compose/compose.staging.sslip.yml
#   SITE_IMAGE        default lcc/site:sslip
#   NODE_IMAGE        default node:24-bookworm
set -euo pipefail

REPO_DIR="${REPO_DIR:-/opt/lcc/repo}"
ENV_FILE="${ENV_FILE:-/opt/lcc/env/staging.sslip.env}"
COMPOSE_PROJECT="${COMPOSE_PROJECT:-lcc-staging-sslip}"
COMPOSE_FILE="${COMPOSE_FILE:-infra/compose/compose.staging.sslip.yml}"
SITE_IMAGE="${SITE_IMAGE:-lcc/site:sslip}"
NODE_IMAGE="${NODE_IMAGE:-node:24-bookworm}"

cd "$REPO_DIR"

if [ ! -f "$ENV_FILE" ]; then
  echo "missing env file: $ENV_FILE" >&2
  exit 1
fi

BOT_USER=$(grep -E '^TELEGRAM_BOT_USERNAME=' "$ENV_FILE" | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'")
if [ -z "$BOT_USER" ]; then
  echo "TELEGRAM_BOT_USERNAME missing in $ENV_FILE" >&2
  exit 1
fi

echo "HEAD=$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
echo "BOT_USER_SET=yes"

docker run --rm \
  -v "$REPO_DIR:/app" \
  -w /app \
  -e PUBLIC_SITE_ORIGIN=https://lawyerchess.com \
  -e PUBLIC_APP_ORIGIN=https://app.lawyerchess.com \
  -e PUBLIC_API_BASE=https://app.lawyerchess.com \
  -e PUBLIC_SITE_INDEXING=0 \
  -e PUBLIC_LEADS_PUBLIC_ENABLED=0 \
  -e "PUBLIC_TELEGRAM_BOT_USERNAME=${BOT_USER}" \
  "$NODE_IMAGE" \
  bash -lc 'corepack enable && pnpm install --frozen-lockfile && pnpm --filter @lcc/i18n build && pnpm --filter @lcc/site build'

docker build -f apps/site/Dockerfile -t "$SITE_IMAGE" .
docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d --no-deps --force-recreate site

sleep 2
echo "=== baked URLs (must not include localhost) ==="
docker exec "${COMPOSE_PROJECT}-site-1" sh -c \
  'grep -oE "localhost:[0-9]+|https://lawyerchess.com|https://app.lawyerchess.com|https://t.me/[A-Za-z0-9_]+" /usr/share/nginx/html/index.html | sort -u' \
  || true

if docker exec "${COMPOSE_PROJECT}-site-1" grep -q 'localhost:' /usr/share/nginx/html/index.html; then
  echo "FAIL: localhost still present in site HTML" >&2
  exit 1
fi

echo "rebuild-staging-site OK"
