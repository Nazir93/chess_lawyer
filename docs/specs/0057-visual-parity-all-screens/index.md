# 0057. Visual parity · all member screens

**Date**: 2026-12-06
**Status**: Accepted

## Summary

Bring Mini App / PWA screens to compositional parity with the club reference screenshots (VibeChess refs 01–43 as composition only): hierarchy, density, button rhythm, card layout, empty states, and type scale. Keep Modern Heritage tokens (Emerald / Champagne / Ivory / Graphite). No VibeChess logos, copy, or faces. Work ships in ordered phases so every listed surface is covered; admin is a follow-up phase after the member app.

## Requirements

**User stories**:

- As a member, every main screen feels like the same product family as the reference compositions (not only the same colors).
- As the club, we keep our brand and 152-ФЗ mock rules; references guide layout only.

**Acceptance criteria**:

- **AC-1**: Umbrella checklist below is complete for every **member** surface (shell + S01–S17 + P01–P04 + Now/clocks/trainers). Each phase ticks its screens in `verify.md`.
- **AC-2**: Changes prefer `@lcc/ui` primitives and tokens; no new ad hoc hex in `apps/web` features (board squares already tokenized stay).
- **AC-3**: Side-by-side review notes per phase cite the reference jpg ids from `docs/design/references/` (or `image/` if a file is only there) and list intentional diffs (no city, no stories, no VibeChess brand).
- **AC-4**: Russian copy stays in `packages/i18n`; no English chrome; no screenshot names/photos.
- **AC-5**: `pnpm --filter @lcc/web typecheck`, ui/web tests for touched packages, `pnpm depcruise` green after each phase merge.
- **AC-6**: Admin (A01–A11) is **out of this feature’s Done when**; tracked as Follow-up phase G (separate scope tick or child feature).

## Decision

**Chosen option**: Phased visual parity epic in `packages/ui` + `apps/web` screen CSS/layout. One umbrella spec; each phase is a buildable milestone under feature 58.

**Implementation skills**: (UI) enhance existing primitives · `telegram-miniapps` for safe areas only

**Assumed**: Reference set in `docs/design/references/` (+ originals under `image/` if needed) is enough; no new Figma. Q33 club photos/logo still open — parity uses composition and placeholders, not customer assets.

## Structure

| Phase                     | Surfaces                                                                 | Primary refs                      |
| ------------------------- | ------------------------------------------------------------------------ | --------------------------------- |
| **A** Shell + Home        | TabBar, AppHeader, S06 Now / upcoming / rating / results / announcements | 04, 05, 12, 39                    |
| **B** Events              | S08 list, S09 detail, S10 register/waitlist cues, S11 my events          | 04, 05, 06, 10, 11                |
| **C** Rating + profiles   | S12, S13 catalog/member, S15 profile/settings                            | 13, 14, 17–21, 31, 32, 34, 36, 38 |
| **D** Auth + inbox + card | S01–S05, S07, S16, P01–P03                                               | 01, 02, 15, 16, 22                |
| **E** Live tools          | Clock, trainers hub / sprint / mate1                                     | 40, 41, 42                        |
| **F** Polish pass         | Cross-screen spacing/type audit, loading skeletons, dark/light           | design.md                         |
| **G** Admin (follow-up)   | A01–A11                                                                  | 23–26                             |

## Feature design

### Scope boundaries

| In                                                  | Out                              |
| --------------------------------------------------- | -------------------------------- |
| Layout, type, spacing, buttons, cards, empty states | New product features / APIs      |
| Token and primitive upgrades in `@lcc/ui`           | VibeChess brand, faces from refs |
| Member Mini App + PWA screens                       | Pixel-perfect clone of VibeChess |
| Phase G listed as follow-up                         | Q33 real club media              |

### Method (every phase)

1. Open the listed reference jpgs and the live screen (or storybook/static).
2. Diff: vertical rhythm, CTA placement, card chrome, header/tab density, empty illustration vs text-only.
3. Fix in primitives first; screen-only CSS only when the primitive must stay flexible.
4. Record intentional non-goals in the phase verify notes.
5. Typecheck + targeted UI tests + depcruise.

### Value sourcing

| Value                | Source                                                   |
| -------------------- | -------------------------------------------------------- |
| Composition targets  | `docs/design/references/*.jpg` + screen-map              |
| Color / type / space | `packages/ui` theme tokens + design.md                   |
| Copy                 | `packages/i18n` only                                     |
| Behavior             | Existing specs 0034–0056 (unchanged unless a layout bug) |

## Build plan

1. Enroll feature 58; accept this umbrella.
2. **Phase A** — shell + Home (highest visibility).
3. **Phase B** — events family.
4. **Phase C** — rating + profiles.
5. **Phase D** — auth, card, inbox, PWA prompts.
6. **Phase E** — clock + trainers.
7. **Phase F** — cross-cutting polish + light theme check.
8. Verify.md checklist for A–F; deploy `web:sslip` after each phase or after A+B minimum.

## Consequences

**Positive**: Closes the “same colors, different product” gap the owner called out.

**Negative**: Large surface area; needs discipline not to reopen product scope. Admin waits until G.

**Migration**: CSS/primitive only; no API migrations.

## Follow-up

- [x] Phase G admin visual parity → feature **59** / spec [0058](../0058-admin-visual-parity/index.md)
- [ ] Q33 real logo/photos once customer delivers
- [ ] Optional motion pass (2–3 intentional motions on Home/events)

## Rationale

See [rationale.md](./rationale.md).
