#!/bin/sh
set -eu
if grep -q '^SUPERADMIN_TELEGRAM_IDS=.' /opt/lcc/env/staging.sslip.env; then
  echo "SUPERADMIN_TELEGRAM_IDS=set"
else
  echo "SUPERADMIN_TELEGRAM_IDS=empty_or_missing"
fi
# do not print the value
docker exec lcc-staging-sslip-postgres-1 psql -U lcc -d lcc -c \
  "select u.telegram_id::text, coalesce(r.role,'(no role)') as role
   from users u
   left join roles r on r.user_id = u.id and r.role in ('admin','superadmin')
   where u.telegram_id in (7696243552, 9000000001)
   order by 1,2;"
docker exec lcc-staging-sslip-postgres-1 psql -U lcc -d lcc -c \
  "select r.role, count(*) from roles r where r.role in ('admin','superadmin') group by 1;"
