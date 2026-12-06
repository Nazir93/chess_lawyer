# Rationale: 0035 MVP UI polish

## Context

MVP screens shipped functionally (events, rating, profile) but many still use plain text lists. Design refs 04–06, 10, 12, 31–38 and findings mark these as «уже в MVP, усиливаем». `@lcc/ui` already has EventCard, StandingsRow, GameRow, RatingRow used mainly in the gallery. Wiring them closes the composition gap without inventing live pairing or trainers.

## Options considered

### Option 1: Wire UI kit on existing DTOs (chosen)

**Pros**: Fast Tracer Bullet; no server risk; matches «composition from refs, not brand copy».

**Cons**: Empty covers/avatars until DTOs grow.

### Option 2: Expand APIs first (covers, participantsPreview, game Δ)

**Pros**: Pixel closer to refs.

**Cons**: New contracts, RBAC, migrations; delays visible polish.

### Option 3: One off CSS only in apps/web

**Pros**: Quick local tweaks.

**Cons**: Duplicates design system; gallery drifts from product.

## Rationale

Option 1. Highest ROI: screens already fetch the data; components already exist. Follow ups own DTO enrichment.

## References

- docs/design/references/findings.md (MVP strengthen table)
- docs/design/screen-map.md
- docs/specs/0003-design-system
- docs/specs/0014-events-calendar, 0025-tournaments-results, 0027-club-rating-profile
