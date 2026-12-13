#!/bin/sh
set -eu
ENV=/opt/lcc/env/staging.sslip.env
REPO=/opt/lcc/repo
COMPOSE="$REPO/infra/compose/compose.staging.sslip.yml"

# Origins only — do not echo secret values.
sed -i \
  -e 's|^APP_ORIGIN=.*|APP_ORIGIN=https://app.lawyerchess.com|' \
  -e 's|^ADMIN_ORIGIN=.*|ADMIN_ORIGIN=https://admin.lawyerchess.com|' \
  -e 's|^PUBLIC_SITE_ORIGIN=.*|PUBLIC_SITE_ORIGIN=https://lawyerchess.com|' \
  -e 's|^TELEGRAM_WEBHOOK_URL=.*|TELEGRAM_WEBHOOK_URL=https://app.lawyerchess.com/v1/telegram/webhook|' \
  -e 's|^VAPID_SUBJECT=.*|VAPID_SUBJECT=mailto:ops@lawyerchess.com|' \
  "$ENV"

grep -E '^(APP_ORIGIN|ADMIN_ORIGIN|PUBLIC_SITE_ORIGIN|TELEGRAM_WEBHOOK_URL)=' "$ENV"

cd "$REPO/infra/compose"
docker compose -f compose.staging.sslip.yml --env-file "$ENV" up -d --force-recreate --no-deps caddy api worker 2>&1 | tail -n 20

echo "waiting for api..."
i=0
while [ "$i" -lt 40 ]; do
  if docker exec lcc-staging-sslip-api-1 wget -qO- http://127.0.0.1:3000/ready >/dev/null 2>&1; then
    echo "api_ready"
    break
  fi
  i=$((i + 1))
  sleep 2
done

echo "done_cutover"
