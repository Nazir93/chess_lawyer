# Review, feat/trainers-sprint, feature 36 and spec 0055, 2026-12-06

**Reviewed by**: GPT-5.6 Sol, author on Composer
**Scope**: 21 branch and working tree files against `main`, plus related auth and header code used to verify gating and navigation
**Verdict**: Changes requested → majors addressed in follow-up on same branch (legal bank, AppHeader/Telegram Back, strict UCI, board key, i18n boardLabel, token colours)

## Summary

The slice stays client only, uses a static bank of 12 rows, keeps the sprint outside the tab bar, and does not add API, server, or LCC Rating writes. Active member gating comes from the existing auth bootstrap, and the black board orientation maps displayed squares to the correct algebraic coordinates. The targeted 7 tests, web typecheck, i18n build, and dependency boundary check pass.

The feature is not ready to merge. Eight of the twelve stored puzzles are illegal positions, illegal moves, or moves that are plainly not mate, while the UI still accepts their stored UCI as correct. The running screen also has no Back action, so AC-3 is not met. AC-1 and AC-6 pass. AC-2, AC-3, and AC-4 need changes. AC-5 is mostly met, with two small i18n and token violations.

## Major

### 🟠 Eight of twelve puzzles are not valid tactics, `apps/web/src/features/trainers/bank.ts:16-28`, `:37-42`, `:50-63`, `:71-91`

**Problem**: Most of the fictional bank is not valid chess content.

1. `fic-02`, `a1a8` moves the rook onto the black king on a8.
2. `fic-03`, `d1d8` hangs the rook to `Kxd8`, since the white king on c6 does not protect d8.
3. `fic-05`, `g7g8q` promotes onto the black king on g8.
4. `fic-07` starts with the white king already checked by Qb2 while it is Black to move. After `b2b1`, White can capture the queen with `Kxb1`.
5. `fic-08`, `e1e8` does not check the king because the black rook on f8 blocks the eighth rank.
6. `fic-10`, `e1e8` moves the rook onto the black king on e8.
7. `fic-11`, `a1a8` does not check the king because the black rook on g8 blocks the eighth rank.
8. `fic-12`, `f6g6` is not a legal knight move.

`PuzzleBoard` only builds a source and destination string, at `PuzzleBoard.tsx:45-73`. It does not validate chess movement. As a result, all of these impossible moves can still be entered and counted as solved.

**Why it matters**: The main user experience is a chess tactics trainer. Most rounds currently teach impossible or losing moves as correct. This breaks AC-2 and AC-4 even though the state tests are green.

**Suggested fix**: Replace the broken rows with independently checked legal positions and solutions. Add a bank validation test that checks every FEN, side to move, legal solution, and expected mate or tactic outcome with a trusted chess rules helper used only in tests if production must stay dependency free.

### 🟠 The sprint has no Back action while running, `apps/web/src/features/trainers/SprintScreen.tsx:49-53`, `:89-94`, `:102-106`

**Problem**: `SprintScreen` receives `onBack`, but none of its three `AppHeader` instances pass it as `onBack`. The callback is only used by the finished summary and the temporary loading fallback. The sprint also does not bind the Telegram BackButton. In a PWA, browser history is not changed when `HomeScreen` switches its local screen state, so browser Back does not return to Home either.

**Why it matters**: AC-3 explicitly requires Back to return to Home. During a running round, the only in-app route out is to press «Завершить», enter the results screen, and then press «На главную».

**Suggested fix**: Pass `onBack` to every sprint `AppHeader`. For Mini App parity, bind the Telegram BackButton through the platform layer, following the existing clock pattern without importing the Telegram SDK into the feature.

## Minor

### 🟡 Solution matching accepts a different promotion move, `apps/web/src/features/trainers/solution.ts:7-11`

**Problem**: `movesMatch("g7g8", "g7g8q")` returns true. Lowercasing and removing optional separators are normalization. Adding a missing promotion piece is not, and AC-4 says a move is correct only when normalized UCI matches the solution. The production board already appends `q`, so this exception is unnecessary for the current UI.

**Suggested fix**: Require equality after normalization. Keep explicit promotion UCI in both the bank and board output.

### 🟡 Selection leaks into the next puzzle after Skip, `apps/web/src/features/trainers/PuzzleBoard.tsx:36-38`, `apps/web/src/features/trainers/SprintScreen.tsx:149-156`

**Problem**: `selected` is local state and is not reset when `fen` or `sideToMove` changes. If a member selects a source square and then presses Skip, the next position can highlight a stale square, including an opponent piece. The next destination click then submits a move from that stale coordinate against the new board.

**Suggested fix**: Reset selection when the puzzle changes, or key `PuzzleBoard` by `puzzle.id`. Add a component test for select, skip, and next puzzle.

### 🟡 The board accessibility label bypasses i18n, `apps/web/src/features/trainers/PuzzleBoard.tsx:80`

**Problem**: `aria-label="board"` is a user facing accessibility string outside `packages/i18n`. It is also English in an otherwise Russian interface.

**Suggested fix**: Add a `trainers.boardLabel` key and use `t()` or pass the translated label into the board.

### 🟡 Sprint CSS adds ad hoc hex colours, `apps/web/src/styles.css:773-819`

**Problem**: The new rules add `#b42318`, `#111`, `#e8d9b5`, `#b58863`, and `#1f4b3a`. The UI convention and design mandate say app features use only `@lcc/ui` tokens, with brand hex values owned by `theme.css`.

**Suggested fix**: Use existing danger, foreground, focus, accent, surface, and border tokens. If board square colours need dedicated semantics, add named light and dark board tokens to the design system rather than defining raw values in the app.

### 🟡 Verification records false passes, `docs/specs/0055-trainers-sprint/verify.md:10-20`

**Problem**: The file marks AC-2 through AC-5 as passed, but it does not validate puzzle legality and overlooks the missing Back action, loose promotion match, hardcoded label, and raw colours.

**Suggested fix**: Reopen the affected checks. Record bank legality and actual Back navigation evidence before marking them passed again.

## Strengths

The Home CTA is only reachable through the existing `member` branch, while suspended users resolve to restricted or blocked screens. The sprint is a local `Screen` variant rather than a fifth tab. The black orientation reverses both rank and file display while preserving the original board coordinates, so input UCI remains correct. The trainer feature has no fetch, API client, server import, contract change, persistence, or rating write.

## Test coverage

I ran `pnpm --filter @lcc/web test -- src/features/trainers`, all 7 tests passed. I also ran the i18n build, web typecheck, web lint command, and `pnpm depcruise`; all returned successfully. The current tests cover UCI string handling, reducer advance and finish, basic FEN parsing, and elapsed formatting. They do not validate the actual puzzle bank, board orientation, Back behavior, or selection reset.
