# 0056. Trainers hub + mate in 1

**Date**: 2026-12-06
**Status**: Accepted

## Summary

Active members open a trainers hub from Home «Сейчас» (реф 40 style, without VibeChess branding). From the hub they start the existing timed Sprint or an untimed Mate in 1 mode that reuses the Assumed fictional FEN bank and board. No new API, engine, or rating writes. Quiz / mate in N / ranks stay out of slice.

## Requirements

**User stories**:

- As an active member, I open «Тренажёры» from Home Now and pick Sprint or Mate in 1.
- As an active member, I solve mate in 1 puzzles one at a time without a sprint timer.
- As the club, we keep content Assumed fictional until a real bank arrives.

**Acceptance criteria**:

- **AC-1**: Home Now replaces the direct «Спринт» CTA with «Тренажёры» that opens the hub full screen (not a 5th tab). Clock and events CTAs stay.
- **AC-2**: Hub lists at least Sprint and Mate in 1 with Russian i18n titles/bodies; Back returns to Home (AppHeader + Telegram BackButton).
- **AC-3**: Sprint opens from the hub with the same behavior as 0055; Back from sprint returns to the hub (not Home).
- **AC-4**: Mate in 1: one puzzle at a time from `SPRINT_BANK` (or shared bank export), no elapsed sprint timer; correct UCI advances; wrong stays; skip advances; optional end/restart when the list is exhausted.
- **AC-5**: No Nest modules, contracts, or LCC Rating writes. Strings in `packages/i18n`. Reuse `PuzzleBoard` / `movesMatch` / bank.
- **AC-6**: Unit tests for mate-in-1 advance/skip (or shared reducer); typecheck / depcruise green.

## Decision

**Chosen option**: Client-only hub + mate in 1 in `apps/web/src/features/trainers/`; Home CTA retargeted to hub.

**Implementation skills**: `tdd` · `telegram-miniapps`

**Assumed**: Same fictional bank as 0055 until club content; hub is a thin mode list (no ranks, no leaderboard).

## Feature design

### Scope boundaries

| In                   | Out                     |
| -------------------- | ----------------------- |
| Trainers hub screen  | Quiz / эрудиция         |
| Mate in 1 untimed    | Mate in N selector      |
| Home CTA «Тренажёры» | Server progress / ranks |
| Reuse sprint + board | New puzzle bank API     |

### Value sourcing

| Value      | Source                                           |
| ---------- | ------------------------------------------------ |
| Mode list  | static in hub UI + i18n                          |
| Puzzles    | `SPRINT_BANK` (0055)                             |
| Move check | `movesMatch`                                     |
| Navigation | local React screen state in Home / trainers flow |

### Feature design notes

- Prefer a small `TrainersFlow` (hub | sprint | mate1) so Home only mounts one feature root.
- Mate in 1 can reuse `reduceSprint` without showing the timer, or a thin `mate1-machine` that only tracks index / solved / skipped.
- Disabled or future modes (quiz) may appear as muted «скоро» rows without navigation (optional; default omit).

## Build plan

1. Spec + scope 57 → in-progress.
2. `TrainersHub` + `TrainersFlow` + Home CTA rename.
3. `MateInOneScreen` (or mode) + tests.
4. Wire sprint back → hub; i18n; typecheck.

## Consequences

**Positive**: Matches реф 40 entry without inventing new backend.

**Negative**: Still fictional puzzles; hub may look sparse with two modes.

**Migration**: Home CTA label change only.

## Follow-up

- [x] Mate in N → feature **60** / spec [0059](../0059-trainers-mate-n/index.md)
- [x] Quiz / эрудиция modes → feature **61** / spec [0060](../0060-trainers-quiz/index.md)
- [ ] Club puzzle bank
- [ ] Trainer ranks / leaderboard

## Rationale

See [rationale.md](./rationale.md).
