# Review, feat/trainers-mate-n, 2026-12-09

**Reviewed by**: Claude Opus (author on Composer)
**Scope**: 15 files, feat/trainers-mate-n vs main (merge base `1503b8a`)
**Verdict**: Blocked → majors addressed on branch (legal mate-in-2 bank + chess.js bank tests + machine coverage)

## Summary

The branch adds a client-only «Мат в N» trainer mode (spec 0059): new puzzle types, a small reducer with tests, `MateNScreen`, a hub card, flow wiring and i18n keys. The reducer, hub wiring and i18n are clean and follow the 0055/0056 pattern, and the trainer tests, typecheck, eslint and prettier all pass. The problem is the content. Checked with chess.js, every puzzle in `MATE_N_BANK` is already mate in 1 on the first move. The "Assumed" opponent replies are impossible moves, two of the three second positions are illegal, and none of the "mating" second moves gives mate. The mode teaches wrong chess and fails AC-4. No test validates the bank, so nothing caught this.

## Blockers

### 🔴 Every puzzle in the mate in 2 bank is wrong chess, `apps/web/src/features/trainers/mate-n-bank.ts:9-61`

**Problem**: I loaded each step into chess.js (temporary script, now deleted) and played its `solutionUci`:

| Puzzle | Step 1 (player move)                        | Assumed reply / step 2 position                                                                                                                         | Step 2 "mate"                                                   |
| ------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| mn2-01 | `e1e8` = **Re8#**, the game is already over | The comment says "…Kh7", but h7 holds a black pawn. The FEN shows the king on h8 in check from Re8 with **White to move**, which is an illegal position | `e8h8` = Rxh8, **capturing the king**                           |
| mn2-02 | `b1b8` = **Rb8#**                           | "…Kg7" is impossible because g7 holds a pawn. The FEN also moves the g-pawn to g6, so it is two black moves, not one                                    | `b8g8` = Rg8+, which is not mate: **Kxg8** (also Kf6, Kf7, Kh6) |
| mn2-03 | `d1d8` = **Qd8#**                           | The FEN shows the king on h8 in check from Qd8 with **White to move**, which is illegal                                                                 | `d8h4` = Qh4, **not even check**                                |

Two of the step 1 positions are copied from the mate in 1 `SPRINT_BANK` (`bank.ts:11`, `bank.ts:25`), and the third is the same back-rank pattern. The comments in the bank also contradict their own FENs (for example "…Kh7" next to a FEN with the king on h8).

**Why it matters**: The whole point of the mode is to teach multi-move mates. As shipped, a member who plays the real mate gets a "next" board showing an illegal position. They are then asked to "mate" by capturing the king or by a quiet queen move, and any real winning move is marked «Неверно». For a club chess product this is visibly broken on the first puzzle. It also misses AC-4 ("Assumed fictional mate in 2 bank") and AC-3 (the next FEN must be the position after the player's move plus a legal opponent reply). The fact that the content is Assumed and fictional means the people in it are invented. It does not exempt the moves from the rules of chess.

**Suggested fix**: Write at least 3 genuine mate in 2 lines.

- The first position must have no mate in 1.
- The first move should be the unique key move, because `movesMatch` accepts exactly one UCI.
- The opponent reply should be forced (only one legal move), or at least the main line the spec accepts. Write that choice down as an `Assumed` in the spec.
- The final move should be the unique mate in the resulting position, otherwise other legitimate mates are marked wrong.
- `step[i+1].fen` must equal step i's FEN with the player move and that single reply applied.

Check each line with a real engine or chess.js before committing, and add the guard described in the next finding.

## Major

### 🟠 Nothing validates `MATE_N_BANK`, and several reducer branches are untested, `apps/web/src/features/trainers/mate-n-machine.test.ts:5-81`

**Problem**:

- There is no sanity test for `MATE_N_BANK`. The existing `bank.test.ts` covers only `SPRINT_BANK`, and the new test fixtures copy the broken bank lines verbatim, so the tests lock in the bad data.
- These reducer branches have no test:
  - solving the **last** puzzle, which finishes through `advanceAfterSolve`'s finish branch (`mate-n-machine.ts:52-60`). AC-6 lists "finish", but finish is only tested through skip.
  - `quit`
  - `restart`
  - `start` with an empty bank
  - an `attempt` or `skip` after the mode has finished
  - skipping in the middle of a puzzle (`stepIndex` 1 resets to 0 on the next puzzle)

**Why it matters**: The blocker above got through every green gate because the content is never checked. Under `TESTS = configured`, untested branching logic is a Major.

**Suggested fix**:

- Add a `mate-n-bank.test.ts` that mirrors `bank.test.ts`. For each step it should check:
  - `sideFromFen(fen) === sideToMove`
  - the `from` square holds a piece of the side to move
  - `steps.length === mateIn`
  - the piece moved in step i sits on its destination square in step i+1's FEN
  - at least 3 puzzles (AC-4)
- The real guard is a dev-only legality and mate check with chess.js, as a test-only devDependency. Spec 0059 says "No chess.js" for runtime, so ask `/architect` whether test-only use is allowed, or record it as an Assumed.
- Add reducer cases for the branches listed above.

## Minor

### 🟡 Opponent reply is invisible: the board just swaps FENs, `apps/web/src/features/trainers/MateNScreen.tsx:143-157`

**Problem**: After a correct non-final move, the `key` change remounts `PuzzleBoard` with the next FEN. Nothing shows that the opponent moved: no last-move highlight and no text such as «Чёрные: Kg8».
**Why it matters**: The user story says the board "shows the opponent reply". In practice the position just jumps, and the player has to work out the reply by eye. That is hard on a phone.
**Suggested fix**: Add an optional `replySan` or `lastMove` to `MateNStep` and render it as a muted i18n line, or highlight the from and to squares. This is a cheap follow-up, and AC-3 does allow the jump as written.

### 🟡 Wrong-flash interval keeps running indefinitely, `apps/web/src/features/trainers/MateNScreen.tsx:38-42`

**Problem**: After one wrong move, `lastWrongAtMs` stays non-null until the player makes a correct move or skips. The 200 ms `setInterval` re-renders the whole screen and board five times a second for as long as the player thinks, which can be minutes. This does fix a real bug in the mate1 variant, where the flash never clears because `now` is never updated (`SprintScreen.tsx:46-50`).
**Suggested fix**: Use a single `setTimeout` of about 900 ms keyed on `lastWrongAtMs` that flips a local `showWrong` flag. Consider applying the same fix to mate1.

### 🟡 `MateNScreen` duplicates most of `SprintScreen`, `apps/web/src/features/trainers/MateNScreen.tsx:47-186`

**Problem**: The finished panel, loading state, header, meta row, wrong placeholder and skip/quit actions are copied nearly line for line, about 140 lines.
**Why it matters**: Any chrome fix, such as the timer issue above or a11y work, now has to be made twice. The quiz mode will make it three times.
**Suggested fix**: Extract a presentational `TrainerShell` or `TrainerFinished` component inside `features/trainers`, with the board and meta passed as children. Only per-mode copy and the reducer should differ.

## Nits

- ⚪ `mate-n-machine.ts:14,66,76,97,101`: `startedAtMs` is written but never read, and `atMs` is unused on `skip` and `quit`. Drop them, or note why they stay for future stats.
- ⚪ `MateNScreen.tsx:107`: `state.puzzles[state.puzzleIndex]!` re-derives what `currentPuzzle(state)` already returns safely. Use the helper and skip the non-null assertion.
- ⚪ `packages/i18n/src/index.ts:876`: `mateNDoneBody` is byte-identical to `mate1DoneBody`. That is fine if the two may diverge; otherwise share a single `trainers.doneCountsBody`.
- ⚪ `i18n mateNProgress` / `MateNScreen.tsx:122`: the `ply` and `plies` params count player moves, not plies (a mate in 2 has 3 plies). Rename them to `move` / `moves`.
- ⚪ `«Мат в N»` as user-facing copy shows a literal "N". Acceptable for the hub, but the progress line already says «Мат в 2». Consider «Мат в 2–3 хода» on the hub once the bank's range is known.
- ⚪ `apps/web/AGENTS.md` trainers line still says "mate-in-N follow-up". Leave it for `/sync`.

## Strengths

- The reducer is small, pure and React-free. It mirrors `sprint-machine` (same event shape, `movesMatch` reuse) and has sensible guards: a no-op on non-running status, and an empty bank goes straight to finished.
- The hub and flow wiring is minimal and type-safe: the `TrainerMode` union is extended, and back from the mode returns to the hub. Sprint and Mate in 1 stay untouched, as AC-4 requires.
- `PuzzleBoard` is keyed by `${puzzle.id}-${stepIndex}`, so selection state resets correctly between steps.
- Every string is in `@lcc/i18n`, with a parity test. There are no `/v1`, contract or rating writes (AC-5). Typecheck, eslint and prettier are clean, and all 12 trainer tests pass.

## Test coverage

`mate-n-machine.test.ts` covers three paths: a correct move advancing a step and then solving, a wrong move staying put, and skipping to finish. `parity-keys.test.ts` covers the new i18n keys. Not covered: any validation of `MATE_N_BANK` (the root cause of the blocker), finishing by solving the last puzzle, `quit`, `restart`, an empty bank, events after finish, and skipping mid-puzzle. There are no component tests for the hub card or `MateNScreen`; that is acceptable here because `/check verify` covers the UI manually (verify.md UI items are still unchecked).
