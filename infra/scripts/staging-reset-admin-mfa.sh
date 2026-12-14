#!/bin/sh
set -eu
docker exec lcc-staging-sslip-postgres-1 psql -U lcc -d lcc -v ON_ERROR_STOP=1 -c \
  "delete from admin_mfa where user_id in (select user_id from admin_credentials where login='admin');"
docker exec lcc-staging-sslip-postgres-1 psql -U lcc -d lcc -c \
  "select c.login, (m.user_id is not null) as has_mfa from admin_credentials c left join admin_mfa m on m.user_id=c.user_id;"
echo "mfa_reset_ok"
