-- Staging pilot: grant active membership to a real Telegram account.
-- Safe to re-run (skips if membership already exists).

DO $$
DECLARE
  v_user_id uuid;
  v_membership_id uuid;
  v_number text;
  v_seq bigint;
BEGIN
  SELECT id INTO v_user_id FROM users WHERE telegram_id = 7696243552;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'user telegram_id=7696243552 not found';
  END IF;

  IF EXISTS (SELECT 1 FROM memberships WHERE user_id = v_user_id) THEN
    RAISE NOTICE 'membership already exists for %', v_user_id;
    RETURN;
  END IF;

  v_membership_id := gen_random_uuid();
  SELECT nextval('membership_number_seq') INTO v_seq;
  v_number := 'LCC-' || lpad(v_seq::text, 4, '0');

  INSERT INTO memberships (
    id, user_id, number, type, honorary, start_date, end_date, status, status_changed_at, created_at
  ) VALUES (
    v_membership_id,
    v_user_id,
    v_number,
    'regular',
    false,
    CURRENT_DATE,
    NULL,
    'active',
    now(),
    now()
  );

  INSERT INTO profiles (user_id, display_name, visibility_flags, language, notification_prefs, updated_at)
  VALUES (
    v_user_id,
    'Пилот staging',
    '{"showInCatalog": true}'::jsonb,
    'ru',
    '{}'::jsonb,
    now()
  )
  ON CONFLICT (user_id) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        updated_at = now();

  INSERT INTO outbox_messages (id, topic, payload, created_at)
  VALUES (
    gen_random_uuid(),
    'membership.granted',
    jsonb_build_object('membershipId', v_membership_id, 'userId', v_user_id),
    now()
  );

  RAISE NOTICE 'granted membership % (%) to user %', v_number, v_membership_id, v_user_id;
END $$;
