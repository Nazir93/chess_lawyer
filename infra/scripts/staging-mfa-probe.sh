#!/bin/sh
set -eu
echo "=== recent api logs ==="
docker logs lcc-staging-sslip-api-1 --since 45m 2>&1 | grep -iE 'mfa|enroll|Unauthorized|Forbidden|rate' | tail -n 50 || true
echo "=== admin user state ==="
docker exec lcc-staging-sslip-postgres-1 psql -U lcc -d lcc -c \
  "select u.telegram_id, c.login, (m.user_id is not null) as has_mfa from users u left join admin_credentials c on c.user_id=u.id left join admin_mfa m on m.user_id=u.id where c.login='admin' or u.telegram_id=7696243552;"
echo "=== otplib smoke inside api ==="
docker exec lcc-staging-sslip-api-1 node --input-type=module -e "
import { generateSecret, generateURI, generate, verify } from 'otplib';
const secret = generateSecret();
const uri = generateURI({ issuer: 'Lawyer Chess Club Admin', label: 'admin', secret });
const code = await generate({ secret });
const token = typeof code === 'string' ? code : code.token;
const v = await verify({ secret, token: String(token), epochTolerance: 30 });
console.log(JSON.stringify({ uri: uri.slice(0,80), token: String(token), valid: v && (v.valid ?? v) }));
"
