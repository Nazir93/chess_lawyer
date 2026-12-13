DO $$
DECLARE uid uuid;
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
WHERE u.telegram_id = 7696243552;
