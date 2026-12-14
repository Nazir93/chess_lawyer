#!/bin/sh
set -eu
ENV=/opt/lcc/env/staging.sslip.env
TG=7696243552

if grep -q "^SUPERADMIN_TELEGRAM_IDS=" "$ENV"; then
  cur=$(grep "^SUPERADMIN_TELEGRAM_IDS=" "$ENV" | cut -d= -f2-)
  case ",$cur," in
    *",$TG,"*|*"$TG"*) echo "SUPERADMIN already includes operator" ;;
    *)
      if [ -z "$cur" ]; then
        sed -i "s/^SUPERADMIN_TELEGRAM_IDS=.*/SUPERADMIN_TELEGRAM_IDS=$TG/" "$ENV"
      else
        sed -i "s/^SUPERADMIN_TELEGRAM_IDS=.*/SUPERADMIN_TELEGRAM_IDS=$cur,$TG/" "$ENV"
      fi
      echo "SUPERADMIN updated"
      ;;
  esac
else
  printf '\nSUPERADMIN_TELEGRAM_IDS=%s\n' "$TG" >> "$ENV"
  echo "SUPERADMIN appended"
fi

if grep -q "^SUPERADMIN_TELEGRAM_IDS=.*$TG" "$ENV"; then
  echo "SUPERADMIN_contains_operator=yes"
else
  echo "SUPERADMIN_contains_operator=no"
  exit 1
fi

docker exec lcc-staging-sslip-postgres-1 psql -U lcc -d lcc -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
  uid uuid;
BEGIN
  SELECT id INTO uid FROM users WHERE telegram_id = 7696243552;
  IF uid IS NULL THEN
    RAISE NOTICE 'user_missing';
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM roles
    WHERE user_id = uid AND role = 'superadmin' AND scope_type = 'global' AND scope_id IS NULL
  ) THEN
    INSERT INTO roles (id, user_id, role, scope_type, scope_id, granted_by, granted_at)
    VALUES (gen_random_uuid(), uid, 'superadmin', 'global', NULL, uid, now());
    RAISE NOTICE 'role_granted';
  ELSE
    RAISE NOTICE 'role_exists';
  END IF;
END $$;
SELECT u.telegram_id::text AS telegram_id, r.role::text AS role
FROM users u
JOIN roles r ON r.user_id = u.id
WHERE u.telegram_id = 7696243552 AND r.role IN ('admin','superadmin');
SQL

cd /opt/lcc/repo/infra/compose
docker compose -f compose.staging.sslip.yml --env-file /opt/lcc/env/staging.sslip.env up -d --force-recreate --no-deps api 2>&1 | tail -n 5
echo api_restarted
