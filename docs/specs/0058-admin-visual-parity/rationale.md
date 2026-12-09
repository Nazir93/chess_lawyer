# Rationale: 0058 admin visual parity

## Problem

Member Mini App/PWA reached compositional parity (0057). Admin still mixes Cormorant/Segoe, raw HTML controls, and a few hard-coded hex values. It reads as a separate prototype. Spec 0057 already named Phase G as follow-up so member Done when could ship first.

## Options

1. **Do nothing** — leave admin until post-pilot.
2. **Phased restyle in `apps/admin`** using `@lcc/ui` + tokens (chosen).
3. **Rebuild admin on a new layout kit** — higher cost, wrong moment.

## Why option 2

Same approach as 0057: composition and tokens, no new product API. A06 has refs; other screens get density/rhythm from design.md and member patterns. Phases G1–G4 keep Tracer Bullet slices reviewable.

## Rejected

Option 1 leaves brand split visible to admins who live in the panel daily. Option 3 invents another system after Modern Heritage is already chosen (0003 / 0057).
