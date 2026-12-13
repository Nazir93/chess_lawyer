-- Admin session: 30 days absolute, 14 days idle (slides on activity).
UPDATE business_rules
SET
  value = '{"absoluteHours":720,"idleMinutes":20160}'::jsonb,
  updated_at = now()
WHERE code = 'BR06'
RETURNING code, value;
