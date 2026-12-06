# Rationale: 0057 visual parity all screens

## Context

After Stage 2 feature work (including trainers), the owner judged the app far from the provided screenshots on buttons, text hierarchy, and layout distribution, aside from the color theme. That matches how Stage 2 was built: Tracer Bullet behavior first, Modern Heritage tokens second, compositional parity only in thin “UI parity” slices that never finished a full visual pass.

References are VibeChess compositions by contract (`docs/design/references/README.md`): scenario and hierarchy, not brand. The gap is still real for LCC’s own Modern Heritage execution.

## Options considered

### Option 1: One screen at a time, ad hoc

**Pros**: Small PRs. **Cons**: No guarantee “all screens” closes; inconsistent primitives.

### Option 2: Phased umbrella covering every member surface (chosen)

**Pros**: Explicit Done when for all member screens; primitives upgraded once; admin deferred as named follow-up. **Cons**: Longer calendar time; needs phase discipline.

### Option 3: Redesign from new Figma

**Pros**: Clean. **Cons**: Blocked on design capacity; Q18 already said no separate Figma at start; delays shipping.

## Rationale

Option 2 answers “all screens” without inventing a new design system or waiting on Figma. Phases A→F are the build order; G (admin) is honest follow-up so member app Done when stays shippable.

## References

- docs/design/screen-map.md
- docs/design/references/README.md
- docs/design/design.md
- specs 0003, 0041 (earlier shell/home parity)
