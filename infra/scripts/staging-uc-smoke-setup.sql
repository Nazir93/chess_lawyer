-- Dedicated smoke events for UC02/UC03 (fictional). Idempotent by title.
-- Cap event: capacity 1 → waitlist/offer. Deadline event: cutoff in the past.

DO $$
DECLARE
  v_id uuid;
  cap_id uuid;
  dl_id uuid;
BEGIN
  SELECT id INTO v_id FROM venues WHERE archived_at IS NULL ORDER BY created_at NULLS LAST LIMIT 1;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'no venue';
  END IF;

  SELECT id INTO cap_id FROM events WHERE title = 'Smoke: capacity waitlist';
  IF cap_id IS NULL THEN
    cap_id := gen_random_uuid();
    INSERT INTO events (
      id, type, title, venue_id, start_at, cutoff_at, capacity, status, registered_count, free_play_after
    ) VALUES (
      cap_id,
      'club_night',
      'Smoke: capacity waitlist',
      v_id,
      now() + interval '5 days',
      now() + interval '4 days',
      1,
      'published',
      0,
      false
    );
  ELSE
    UPDATE events SET
      start_at = now() + interval '5 days',
      cutoff_at = now() + interval '4 days',
      capacity = 1,
      status = 'published',
      registered_count = 0
    WHERE id = cap_id;
    DELETE FROM seat_offers
    WHERE registration_id IN (
      SELECT id FROM registrations WHERE event_id = cap_id
    );
    DELETE FROM registrations WHERE event_id = cap_id;
  END IF;

  SELECT id INTO dl_id FROM events WHERE title = 'Smoke: deadline closed';
  IF dl_id IS NULL THEN
    dl_id := gen_random_uuid();
    INSERT INTO events (
      id, type, title, venue_id, start_at, cutoff_at, capacity, status, registered_count, free_play_after
    ) VALUES (
      dl_id,
      'club_night',
      'Smoke: deadline closed',
      v_id,
      now() + interval '2 days',
      now() - interval '1 hour',
      8,
      'published',
      0,
      false
    );
  ELSE
    UPDATE events SET
      start_at = now() + interval '2 days',
      cutoff_at = now() - interval '1 hour',
      capacity = 8,
      status = 'published',
      registered_count = 0
    WHERE id = dl_id;
    DELETE FROM seat_offers
    WHERE registration_id IN (
      SELECT id FROM registrations WHERE event_id = dl_id
    );
    DELETE FROM registrations WHERE event_id = dl_id;
  END IF;

  RAISE NOTICE 'CAP=%', cap_id;
  RAISE NOTICE 'DEADLINE=%', dl_id;
END $$;

SELECT id, title, status, capacity, start_at, cutoff_at
FROM events
WHERE title IN ('Smoke: capacity waitlist', 'Smoke: deadline closed');
