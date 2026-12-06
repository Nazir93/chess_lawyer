# Rationale: 0055 trainers sprint

## Context

Scope feature 36 was parked until a puzzle bank existed. Clocks (0034) already shipped client-only under Home «Сейчас» and explicitly left trainers out. Product agreed (2026-12-06): logos/Q33 later; continue with a fictional in-repo bank and a sprint-only first slice. TZ §9 forbids online games and a chess engine in MVP.

## Options considered

### Option 1: Wait for real club content

**Pros**: Honest content. **Cons**: Blocks Stage 2 indefinitely.

### Option 2: Client-only sprint + fictional bank (chosen)

**Pros**: Tracer Bullet end to end; no API; matches clocks pattern; bank swappable. **Cons**: Demo puzzles until replaced.

### Option 3: External puzzle API (e.g. Lichess)

**Pros**: Large corpus. **Cons**: Dependency, ToS, network, privacy review; heavier than needed for first slice.

## Rationale

Option 2 unblocks the feature under Assumed content while keeping server and rating surfaces clean. Sprint-only matches реф 41 intensity without building a full hub.

## References

- Spec 0034 live now / clocks (trainers follow-up)
- Design refs 39–41 (trainers / sprint) — visual inspiration; no VibeChess branding
- TZ §9 no engine / online play in MVP
