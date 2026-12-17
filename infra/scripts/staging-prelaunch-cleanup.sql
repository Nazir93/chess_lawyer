-- Staging pre-launch cleanup (feature 34 / docs/acceptance/pre-launch-cleanup.md).
-- Keep real member LCC-0012. Soft-cancel seed noise; do not hard-delete audit history.
-- SAFETY: run only after: SET app.allow_prelaunch_cleanup = '1';

DO $$
BEGIN
  IF current_setting('app.allow_prelaunch_cleanup', true) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'Refusing cleanup: SET app.allow_prelaunch_cleanup = ''1'' first (feature 34)';
  END IF;
END $$;

BEGIN;

-- 1) Drop admin/superadmin from «Пилот staging» (LCC-0013).
DELETE FROM roles
WHERE role IN ('admin', 'superadmin')
  AND user_id IN (
    SELECT m.user_id FROM memberships m WHERE m.number = 'LCC-0013'
  );

-- 2) Terminate generated seed members LCC-0001…0011 and 0013. Keep LCC-0012.
UPDATE memberships
SET status = 'terminated',
    status_changed_at = NOW()
WHERE number IN (
  'LCC-0001','LCC-0002','LCC-0003','LCC-0004','LCC-0005','LCC-0006',
  'LCC-0007','LCC-0008','LCC-0009','LCC-0010','LCC-0011','LCC-0013'
)
AND status <> 'terminated';

-- 3) Archive example venues.
UPDATE venues
SET archived_at = COALESCE(archived_at, NOW())
WHERE archived_at IS NULL
  AND (
    name ILIKE '%(пример)%'
    OR address ILIKE '%(пример)%'
    OR address ILIKE '%вымышленн%'
  );

-- 4) Cancel smoke / demo / photo test events.
UPDATE events
SET status = 'cancelled',
    cancel_reason = COALESCE(cancel_reason, 'pre-launch cleanup')
WHERE status <> 'cancelled'
  AND (
    title ILIKE '%Smoke%'
    OR title ILIKE '%Демо%'
    OR title ILIKE '%ТЕСТ Lawyerchess%'
    OR title ILIKE '%Demo%'
  );

-- 5) Revoke test invites (match intended_for text used in admin lists).
UPDATE invites
SET status = 'revoked',
    revoked_at = COALESCE(revoked_at, NOW())
WHERE status NOT IN ('revoked', 'exhausted')
  AND (
    intended_for ILIKE '%ТЕСТ%'
    OR intended_for ILIKE '%тест%'
    OR intended_for ILIKE '%staging%'
    OR intended_for ILIKE '%Smoke%'
  );

COMMIT;

SELECT number, status FROM memberships WHERE number IN ('LCC-0012','LCC-0013') ORDER BY number;
SELECT count(*) AS active_members FROM memberships WHERE status = 'active';
SELECT id::text, intended_for, status FROM invites ORDER BY created_at DESC LIMIT 10;
SELECT name, archived_at IS NOT NULL AS archived FROM venues ORDER BY name;
