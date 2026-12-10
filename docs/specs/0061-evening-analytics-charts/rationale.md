# Rationale: 0061 evening analytics charts

## Context

Spec 0040 shipped MetricTiles and deferred histogram / scatter. Findings from реф 08 name composition by rating and strength vs rating (≥3 games). Pilot is parked; trainers quiz just merged.

## Options considered

### Option 1: Client from standings (chosen)

**Pros**: No API; fast; uses rating already enriched (0051).

**Cons**: Not a true pre event snapshot.

### Option 2: Server eveningStats extension

**Pros**: One source of truth for bands.

**Cons**: Heavier contracts; still needs Assumed rating source.

### Option 3: Wait for rating snapshots

**Pros**: Accurate «до встречи».

**Cons**: Blocks the deferred row indefinitely.

## Rationale

Option 1 matches Tracer Bullet and the deferred wording from 0040. Snapshot accuracy is an honest Assumed follow up.

## References

- Spec 0040
- `docs/design/references/findings.md` (реф 08 charts)
