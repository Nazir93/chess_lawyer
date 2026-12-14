UPDATE events
SET
  cutoff_at = now() + interval '2 days',
  start_at = now() + interval '3 days'
WHERE id = '01a24b4b-809b-723c-87a7-7ed7c3ee9e3a'
RETURNING id, title, cutoff_at, start_at;
