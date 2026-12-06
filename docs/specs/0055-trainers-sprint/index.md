# 0055. Trainers sprint (fictional puzzle bank)

**Date**: 2026-12-06
**Status**: Accepted

## Summary

Active members open a timed tactics sprint from Home «Сейчас»: a short series of positions from a fictional in-repo bank, played on a client-only board. Correct move is compared to a stored solution (no chess engine, no new API, no club logos). Other trainer modes and server progress stay out of slice.

## Requirements

**User stories**:

- As an active member, I start a sprint from Home «Сейчас» without leaving the four-tab MVP nav.
- As an active member, I solve a timed series of tactics positions on one phone and see a simple score at the end.
- As the club, we ship this without waiting for Q33 logos or a real puzzle catalog (Assumed fictional bank).

**Acceptance criteria**:

- **AC-1**: Home `now` section (active member only) keeps empty live copy and clock CTA; adds a second CTA «Спринт» that opens the sprint screen full screen (not a 5th tab). Suspended / non-members do not see it.
- **AC-2**: Sprint uses a static bank of **8–15** fictional puzzles shipped in `apps/web` (id, fen, side to move, solution UCI or SAN, optional hint). No network fetch for puzzles. Bank is clearly marked fictional / replaceable.
- **AC-3**: Sprint UI: countdown or elapsed timer, current index / total, chessboard for the position, skip and quit, end summary (solved / skipped / time). Back returns to Home; session may reset on leave (no server persistence).
- **AC-4**: A move is correct only if it matches the puzzle `solution` (normalize UCI). Wrong move shows brief feedback and stays on the same puzzle (or one retry policy fixed in Feature design). No Stockfish / server analysis.
- **AC-5**: No new Nest modules, tables, OpenAPI paths, or LCC Rating writes. Strings in `packages/i18n` (`now.*` + `trainers.*`). Tokens from `@lcc/ui` / Modern Heritage; no VibeChess branding; no club logo assets.
- **AC-6**: Unit tests cover solution matching and at least one sprint state transition (start → correct → advance → finish). `pnpm typecheck` / lint / depcruise green for touched packages.

## Decision

**Chosen option**: Client-only sprint in `apps/web/src/features/trainers/` with in-repo FEN bank; entry from Home Now; no API.

**Implementation skills**: `tdd` · `telegram-miniapps`

**Assumed**: Puzzle content is fictional until the club supplies a real bank; swapping bank data must not require API changes in this slice.

## Feature design

### Scope boundaries

| In                         | Out                                      |
| -------------------------- | ---------------------------------------- |
| Home Now CTA «Спринт»      | Trainer hub / mate-in-N / quiz modes     |
| Static FEN bank + board UI | Chess engine, online play                |
| Timed sprint + local score | Server progress, leaderboard, LCC Rating |
| Solution string match      | Opening books, PGN import UI             |
|                            | Q33 logos / site photos                  |
|                            | Admin puzzle CMS                         |

### Data model sketch

No DB. Client:

```
Puzzle = { id, fen, sideToMove: "w"|"b", solutionUci: string, theme?: string }
SprintState = {
  status: idle | running | finished
  puzzleIndex: number
  solvedIds: string[]
  skippedIds: string[]
  startedAtMs: number | null
  elapsedMs: number
}
```

### API surface

None new.

### Auth model

Same as Home / clock: active member session only (UI gate).

### Value sourcing

| Value          | Source                                       |
| -------------- | -------------------------------------------- |
| Puzzle list    | `features/trainers/bank.ts` (or `bank.json`) |
| Solution check | `normalizeUci` + equality                    |
| Timer          | `performance.now()` / Date like clock        |
| Theme / copy   | `@lcc/ui` + `packages/i18n`                  |

### Feature design notes

- Board: minimal interactive 8×8 (click source → click target → UCI). Prefer no heavy deps; if a small board helper is added, keep it client-only and listed in Follow-up for license check.
- Orientation: board flips so the side to move is at the bottom.
- Wrong move: flash error, clear selection, do not auto-advance.
- Skip: count as skipped, advance.
- End: show solved count, skipped count, elapsed; CTA «Ещё раз» and «На главную».

## Build plan

1. Spec + scope 36 → in-progress.
2. `bank.ts` + `solution.ts` (normalize + match) + unit tests.
3. `SprintScreen` + board component + sprint state helper (test first for advance/finish).
4. Wire Home Now CTA + i18n.
5. typecheck / lint / depcruise; verify.md commands.

## Consequences

**Positive**: Unblocks Stage 2 trainers without club media or engine; same pattern as client-only clocks.

**Negative**: Fictional puzzles are not club content; must be replaced later. No cross-device progress.

**Migration**: None.

## Follow-up

- [ ] Replace fictional bank with club-approved positions
- [x] Trainer hub (реф 40) and mate in 1 → spec 0056 / feature 57
- [ ] Other modes (quiz / mate in N)
- [ ] Optional server progress / leaderboard (new spec)
- [ ] Live pairing on «Сейчас» (0034 follow-up)

## Rationale

See [rationale.md](./rationale.md).
