# Rationale: 0047 S12 / S13 / S15 parity (Milestone C)

## Context

Spec 0041 shipped shell and Home (Milestone A). Spec 0045 shipped Events S08/S09 (Milestone B). Follow-ups on both named Milestone C: rating table, player profile, and my profile against refs 13, 31, 32, 38. Screens already work on real APIs from features 17/18/23. The gap is chrome: loading skeletons, section rhythm, PhotoUpload, and the language control that the settings API already supports.

## Options considered

### Option 1: Client only parity (chosen)

Reuse `@lcc/ui` and 0045 patterns. Touch only `apps/web` and i18n. No contracts or server changes. Language row persists preference without switching locale until an `en` dictionary exists (Assumed AC-6 A).

**Pros**: Fast Tracer Bullet; matches Milestone B shape; no deploy coupling; honest about missing en UI.

**Cons**: Ref 32 game cards stay incomplete without Δ and opponent avatar; English choice is preference only.

### Option 2: Client + extend game history DTO

Add per game Δ and opponent avatarUrl in the same slice.

**Pros**: Closer to ref 32.

**Cons**: Crosses module/API boundary; slows Milestone C; better as its own feature after visual chrome lands.

### Option 3: Full S12 period filter + rating chart

Needs product rules and likely new endpoints.

**Pros**: Closest to TZ wishlist.

**Cons**: Out of Milestone C intent; period filter was already out of 0035.

## Rationale

Milestone B proved client only chrome works. Milestone C should close the same gap on S12/S13/S15. Language and avatar APIs already exist, so wiring them is still client work. Defer DTO gaps to follow-ups (and features 52/53 already enrolled for related polish).

## References

- Specs 0041, 0045 follow-ups
- `docs/design/screen-map.md` S12/S13/S15
- Refs 13, 31, 32, 38 under `docs/design/references/`
