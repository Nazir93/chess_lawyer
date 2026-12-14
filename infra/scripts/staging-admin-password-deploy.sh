#!/bin/sh
set -eu
ENV=/opt/lcc/env/staging.sslip.env
REPO=/opt/lcc/repo
COMPOSE_DIR="$REPO/infra/compose"
LOGIN="${ADMIN_BOOTSTRAP_LOGIN:-admin}"
PASSWORD="${ADMIN_BOOTSTRAP_PASSWORD:?ADMIN_BOOTSTRAP_PASSWORD required}"

grep -q '^ADMIN_BOOTSTRAP_LOGIN=' "$ENV" \
  && sed -i "s|^ADMIN_BOOTSTRAP_LOGIN=.*|ADMIN_BOOTSTRAP_LOGIN=$LOGIN|" "$ENV" \
  || echo "ADMIN_BOOTSTRAP_LOGIN=$LOGIN" >>"$ENV"
grep -q '^ADMIN_BOOTSTRAP_PASSWORD=' "$ENV" \
  && sed -i "s|^ADMIN_BOOTSTRAP_PASSWORD=.*|ADMIN_BOOTSTRAP_PASSWORD=$PASSWORD|" "$ENV" \
  || echo "ADMIN_BOOTSTRAP_PASSWORD=$PASSWORD" >>"$ENV"

cd "$COMPOSE_DIR"
# Migrate via the freshly loaded API image on the compose network.
docker compose -f compose.staging.sslip.yml --env-file "$ENV" run --rm --no-deps \
  -e DATABASE_URL="$(grep '^DATABASE_URL=' "$ENV" | cut -d= -f2-)" \
  api \
  node dist/db/migrate.js 2>&1 | tail -n 30

docker compose -f compose.staging.sslip.yml --env-file "$ENV" up -d --force-recreate --no-deps api admin 2>&1 | tail -n 20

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

docker exec lcc-staging-sslip-api-1 node -e "
const body=JSON.stringify({login:process.env.ADMIN_BOOTSTRAP_LOGIN,password:process.env.ADMIN_BOOTSTRAP_PASSWORD});
fetch('http://127.0.0.1:3000/v1/auth/admin/password/login',{method:'POST',headers:{'Content-Type':'application/json'},body})
  .then(async r=>{const t=await r.text(); console.log('password_login_smoke='+r.status+':'+(t.slice(0,160)));})
  .catch(e=>{console.log('password_login_smoke_err='+e); process.exit(1);});
"

echo "deploy_admin_password_ok"
