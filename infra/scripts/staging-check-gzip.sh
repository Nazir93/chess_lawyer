#!/bin/sh
set -eu
html=$(curl -sS https://app.lawyerchess.com/)
js=$(printf '%s' "$html" | sed -n 's/.*src="\(\/assets\/index-[^"]*\.js\)".*/\1/p' | head -1)
echo "js=$js"
curl -sS -H 'Accept-Encoding: gzip' -D - -o /tmp/lcc.js.gz "https://app.lawyerchess.com$js" | tr -d '\r' | awk 'BEGIN{IGNORECASE=1} /^HTTP\/|^content-encoding:|^content-length:/{print}'
ls -la /tmp/lcc.js.gz
# show if HTML still always loads telegram sdk
printf '%s' "$html" | grep -n 'telegram-web-app' || echo 'telegram-web-app: conditional (ok)'
