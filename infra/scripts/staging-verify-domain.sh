#!/bin/sh
set -eu
docker cp /tmp/tg-domain-probe.mjs lcc-staging-sslip-api-1:/tmp/tg-domain-probe.mjs 2>/dev/null || true
docker exec -w /app lcc-staging-sslip-api-1 node /tmp/tg-domain-probe.mjs
echo ---
for u in \
  https://app.lawyerchess.com/live \
  https://app.lawyerchess.com/ \
  https://admin.lawyerchess.com/ \
  https://lawyerchess.com/
do
  curl -sS -o /dev/null -w "%{http_code} $u\n" "$u"
done
echo ---
grep -E '^(APP_ORIGIN|ADMIN_ORIGIN|TELEGRAM_BOT_USERNAME|TELEGRAM_WEBHOOK_URL)=' /opt/lcc/env/staging.sslip.env
