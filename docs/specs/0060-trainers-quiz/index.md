# 0060. Trainers · эрудиция (quiz)

**Date**: 2026-12-09
**Status**: Accepted

## Summary

Active members open «Эрудиция» from the trainers hub and answer Assumed multiple choice questions about chess rules and club terms. No board, no API, no rating. Histogram / live pairing stay deferred.

## Requirements

**User stories**:

- As an active member, I pick «Эрудиция» on the hub and answer one question at a time.
- As an active member, a wrong answer stays on the same question with feedback; a correct answer advances; skip advances.
- As the club, quiz content stays Assumed fictional until a real pack arrives.

**Acceptance criteria**:

- **AC-1**: Hub lists Эрудиция (Russian i18n) beside Sprint / Mate modes; Back from the mode returns to the hub.
- **AC-2**: Each item is `{ id, prompt, choices[], correctIndex }`. Wrong stays and flashes; correct advances; skip advances; finish shows solved/skipped counts.
- **AC-3**: Assumed bank of at least 5 questions (chess rules / club glossary style; invented people only if named).
- **AC-4**: No Nest modules, contracts, board, engine, or LCC Rating writes. Strings in `@lcc/i18n`.
- **AC-5**: Unit tests for the quiz reducer (correct, wrong, skip, finish, restart); typecheck / depcruise green.

## Decision

**Chosen option**: Client only quiz mode in `apps/web/src/features/trainers/`; thin machine + static bank; screen reuses AppHeader / EmptyState chrome like Mate in N (no shared shell refactor required in this slice).

**Implementation skills**: `tdd` · `telegram-miniapps`

**Assumed**: Fictional Q&A bank until club content; four choices per question; single correct index.

## Feature design

### Scope boundaries

| In                     | Out                        |
| ---------------------- | -------------------------- |
| Hub row «Эрудиция»     | Board / mate modes changes |
| MCQ bank + reducer     | Server progress / ranks    |
| Correct / wrong / skip | Timed quiz, leaderboards   |

### Value sourcing

| Value     | Source                         |
| --------- | ------------------------------ |
| Mode      | hub + i18n                     |
| Questions | `QUIZ_BANK` Assumed            |
| Check     | `choiceIndex === correctIndex` |

## Build plan

1. Spec + scope 61 → in-progress.
2. Types + bank + quiz machine (TDD) → **AC-2, AC-3, AC-5**.
3. Hub + flow + screen + i18n → **AC-1, AC-4**.
4. Typecheck / depcruise / verify.md → **AC-4, AC-5**.

## Consequences

**Positive**: Hub fills the empty «quiz» slot from trainers follow ups without inventing a board UX.

**Negative**: Assumed trivia may feel thin until club writers replace the bank.

**Migration**: None.

## Follow-up

- [ ] Club authored quiz pack
- [ ] Timed quiz / score streak
- [ ] Evening analytics histogram / scatter (0040)
- [ ] Live pairing on «Сейчас» (0034)

## Rationale

See [rationale.md](./rationale.md).
