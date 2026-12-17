#!/usr/bin/env bash
# Rebuild and recreate api+admin on staging (lawyerchess VPS).
# Optional: RUN_CLEANUP=1 to apply staging-prelaunch-cleanup.sql after ready.
set -euo pipefail
cd /opt/lcc/repo
git fetch origin
git checkout main
git pull --ff-only origin main
echo "REPO=$(git rev-parse --short HEAD)"

ENV_FILE=/opt/lcc/env/staging.sslip.env
BOT_USER=$(grep -E '^TELEGRAM_BOT_USERNAME=' "$ENV_FILE" | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'")
export DOCKER_BUILDKIT=1

docker run --rm -v /opt/lcc/repo:/app -w /app \
  -e NODE_OPTIONS=--max-old-space-size=8192 \
  -e "VITE_TELEGRAM_BOT_USERNAME=${BOT_USER}" \
  -e VITE_SITE_ORIGIN=https://lawyerchess.com \
  node:24-bookworm \
  bash -lc 'corepack enable && corepack prepare pnpm@10.32.1 --activate && pnpm install --frozen-lockfile && pnpm --filter @lcc/contracts build && pnpm --filter @lcc/i18n build && pnpm --filter @lcc/ui build && pnpm --filter @lcc/server exec tsc -p tsconfig.build.json && pnpm --filter @lcc/admin build'

docker build -f apps/server/Dockerfile -t lcc/api:sslip .
docker build -f apps/admin/Dockerfile -t lcc/admin:sslip .

cd /opt/lcc/repo/infra/compose
docker compose -p lcc-staging-sslip -f compose.staging.sslip.yml --env-file "$ENV_FILE" \
  up -d --force-recreate --no-deps api admin

for i in $(seq 1 36); do
  if docker exec lcc-staging-sslip-api-1 node -e "fetch('http://127.0.0.1:3000/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
    echo API_READY
    break
  fi
  sleep 5
done

if [[ "${RUN_CLEANUP:-0}" == "1" ]]; then
  docker cp /opt/lcc/repo/infra/scripts/staging-prelaunch-cleanup.sql \
    lcc-staging-sslip-postgres-1:/tmp/staging-prelaunch-cleanup.sql
  docker exec lcc-staging-sslip-postgres-1 \
    psql -U lcc -d lcc -v ON_ERROR_STOP=1 -f /tmp/staging-prelaunch-cleanup.sql
fi

echo DEPLOY_STAGING_API_ADMIN_DONE
