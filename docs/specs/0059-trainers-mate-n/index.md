# 0059. Trainers · мат в N

**Date**: 2026-12-09
**Status**: Accepted

## Summary

Active members open «Мат в N» from the trainers hub and solve multi move mate puzzles. The player enters their moves; the app plays the opponent replies from the Assumed bank line. No quiz mode, no API, no rating. Quiz / эрудиция stays deferred.

## Requirements

**User stories**:

- As an active member, I pick «Мат в N» on the hub and solve puzzles that need more than one move.
- As an active member, after my correct move the board shows the opponent reply from the solution line, then I continue until mate.
- As the club, content stays Assumed fictional until a real bank arrives.

**Acceptance criteria**:

- **AC-1**: Hub lists Mate in N (Russian i18n) beside Sprint and Mate in 1; Back from the mode returns to the hub.
- **AC-2**: Each puzzle is a list of player steps `{ fen, solutionUci, sideToMove }`. Wrong stays; skip advances to the next puzzle.
- **AC-3**: After a correct player ply that is not the last, the board jumps to the next step FEN (opponent reply Assumed baked into that FEN). No chess engine in MVP of this slice.
- **AC-4**: Assumed fictional mate in 2 bank (at least 3 positions); mate in 1 bank unchanged for Sprint / Mate in 1.
- **AC-5**: No Nest modules, contracts, or LCC Rating writes. Strings in `@lcc/i18n`. Reuse `PuzzleBoard` / `movesMatch`.
- **AC-6**: Unit tests for the mate in N reducer (correct ply, auto reply, wrong, skip, finish); typecheck / depcruise green.

## Decision

**Chosen option**: Client only Mate in N mode; step list with FEN per player move (opponent replies Assumed pre baked). No chess.js. Dedicated thin machine (not sprint timer).

**Implementation skills**: `tdd` · `telegram-miniapps`

**Assumed**: Fictional mate in 2 bank until club content; each puzzle uses one Assumed main-line opponent reply (forced or chosen); quiz / эрудиция out of slice; N is fixed by each puzzle (`mateIn`), not a hub selector in MVP of this slice. Bank positions must be legal chess (no mate in 1 on step 1; final ply mates), checked in tests with `chess.js`.

## Feature design

### Scope boundaries

| In                         | Out                     |
| -------------------------- | ----------------------- |
| Hub row «Мат в N»          | Quiz / эрудиция         |
| Multi step player FEN list | Engine / legal move gen |
| Next-step FEN after reply  | Server progress / ranks |
| Assumed mate in 2 bank     | Hub N picker UI         |

### Value sourcing

| Value         | Source                                     |
| ------------- | ------------------------------------------ |
| Mode list     | hub + i18n                                 |
| Mate in N set | `MATE_N_BANK` (new Assumed)                |
| Move check    | `movesMatch` on current step `solutionUci` |
| Board         | existing `PuzzleBoard` + step FEN          |

### Feature design notes

- `MateNPuzzle = { id, mateIn, steps: { fen, sideToMove, solutionUci }[] }`.
- Sprint / Mate in 1 keep `Puzzle` + `SPRINT_BANK` unchanged.
- `TrainersFlow` gains `mateN` mode; screen mirrors Mate in 1 chrome (header, skip, again) without elapsed timer.

## Build plan

1. Spec + scope 60 → in-progress.
2. Types + `MATE_N_BANK` + mate-n machine (TDD) → **AC-2, AC-3, AC-4, AC-6**.
3. Hub + flow + screen + i18n → **AC-1, AC-5**.
4. Typecheck / depcruise / verify.md → **AC-5, AC-6**.

## Consequences

**Positive**: Hub matches реф 40 depth without inventing quiz content.

**Negative**: Still fictional puzzles; without a legal move engine, wrong illegal clicks stay soft (same as mate1).

**Migration**: None.

## Follow-up

- [x] Quiz / эрудиция mode → feature **61** / spec [0060](../0060-trainers-quiz/index.md)
- [ ] Hub selector for N (2 / 3)
- [ ] Club puzzle bank
- [ ] Evening analytics histogram / scatter (0040)

## Rationale

See [rationale.md](./rationale.md).
