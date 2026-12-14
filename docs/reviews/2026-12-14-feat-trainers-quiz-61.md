# Review, feat/trainers-quiz (commit 03313be, PR #20), 2026-12-14

**Reviewed by**: Claude Opus 5.5 (author on Composer / Grok Build)
**Scope**: 19 files (9 code: `apps/web` trainers + styles, `packages/i18n`; 10 docs), commit `03313be^..03313be` (already merged)
**Verdict**: Approve with nits

## Summary

Adds the «Эрудиция» mode to the trainers hub: a pure quiz reducer (`quiz-machine.ts`), a static Assumed bank of 6 four-choice questions, a `QuizScreen` that mirrors `MateNScreen`, hub/flow wiring, six i18n keys and a parity test. The slice stays client-only and inside its spec 0060 boundaries: no `/v1`, no contracts, no board, no LCC Rating writes. The reducer is correct on every path I traced, and `pnpm --filter @lcc/web test -- quiz` passes (4/4). The issues are small. The question bank keeps user-facing Russian text outside `@lcc/i18n` (a deviation from AC-4 and AGENTS.md), the wrong-answer flash uses an over-complicated three-timer pattern, the reducer tests miss a few branches, and `verify.md` has its UI checks unticked even though the scope marks the feature verified.

## Minor

### 🟡 Quiz content hard-coded outside `@lcc/i18n`; type comment promises i18n keys the screen can't resolve, `apps/web/src/features/trainers/quiz-bank.ts:7-59`, `quiz-types.ts:4`, `QuizScreen.tsx:131,157`

**Problem**: All prompts and choices (about 30 user-visible Russian strings) are literals in `apps/web`. The comment on `QuizItem.prompt` says the value may be an "i18n key under trainers.quiz.\*", but `QuizScreen` renders `item.prompt` and `label` as-is, never through `t()`. If someone followed the comment, the UI would show the raw key.
**Why it matters**: AGENTS.md says «строки только в packages/i18n… все строки в словарях (под будущий английский)», and spec 0060 AC-4 says "Strings in `@lcc/i18n`". The Global stage (RU+EN) will need this content localized. The comment also points future authors toward a contract the code doesn't support.
**Suggested fix**: Choose one approach and record it. Either (a) move prompts and choices under `trainers.quiz.<id>.*` in `@lcc/i18n` and have the bank hold only keys plus `correctIndex`, resolving them with `t()` in the screen; or (b) add an explicit `Assumed` line to spec 0060 saying the bank is content data, localized together with the future club pack, outside the UI-string rule. In both cases, fix the `quiz-types.ts` comment to match what the screen actually does.

### 🟡 Wrong-answer flash uses three timers and depends on a timer tie-break, `apps/web/src/features/trainers/QuizScreen.tsx:37-49`

**Problem**: To hide a 900 ms banner, the effect starts a 200 ms `setTimeout` (redundant, because the interval's first tick does the same thing), a 200 ms `setInterval`, and a 1000 ms `setTimeout` that clears the interval. The banner only clears if the interval's 5th tick (due at 1000 ms) runs before the stop timeout (also due at 1000 ms). If the stop timer won, `now` would stay at about 800 ms and `wrongFlash` would remain `true` until the user answered again.
**Why it matters**: I measured it in Chromium (20 runs, plus runs with 400 ms of main-thread blocking): the tick always fired first and the banner cleared every time, so this is not a confirmed bug. But correctness rests on undocumented same-deadline ordering, and it hasn't been checked on iOS Telegram (WKWebView). It is also more complex than the sibling `MateNScreen`, which simply keeps ticking.
**Suggested fix**: Use a single `setTimeout` for the remaining window, `900 - (performance.now() - lastWrongAtMs)`, that bumps `now` (or flips a `flashVisible` flag). Clear it in cleanup. This removes both the tie and the polling.

### 🟡 "Верно: N" on the finish screen counts answers that were only correct after retries, `apps/web/src/features/trainers/quiz-machine.ts:97-102`, `packages/i18n/src/index.ts` (`quizDoneBody`)

**Problem**: Wrong answers don't advance and aren't counted, so every question the user doesn't skip or quit on ends up in `solvedIds`. With four choices, anyone who keeps tapping gets "Верно: 6".
**Why it matters**: AC-2 ("finish shows solved/skipped counts") is technically met, but the user-facing label «Верно» implies the answer was right, not "eventually found". The number tells the player nothing.
**Suggested fix**: Track first-try correctness (for example `firstTryIds`, or a `wrongAttempts` counter that resets per item) and show that count, or rename the label to something like «Отвечено». Product call; note it as a follow-up in the spec if deferred.

### 🟡 Reducer tests skip several branches the spec asks for, `apps/web/src/features/trainers/quiz-machine.test.ts:42-74`

**Problem**: The tests cover the happy path, a wrong answer, skip, quit, restart and an empty bank, but leave out:

- skipping the **last** item, which goes through the `advance` → `finished` branch with `skippedIds`;
- restart actually resetting `solvedIds` and `skippedIds` (line 52 checks only `status` and `index`, even though `skippedIds` is non-empty at that point);
- wrong then correct (the advance branch clearing `lastWrongAtMs`);
- `answer`, `skip` and `quit` being ignored when `idle` or `finished`;
- bank invariants: unique `id`s (they feed React keys and `solvedIds`), unique choices per item, and exactly 4 choices (the spec's Assumed shape; the test only checks `>= 2`).

**Why it matters**: TESTS are configured and AGENTS.md calls for test-first state machines. A regression in restart or last-item skip would directly corrupt the finish counts, and nothing would catch it.
**Suggested fix**: Add these cases to the existing describe blocks. No new infrastructure is needed.

### 🟡 Manual verification left unticked while the scope marks the feature verified and done, `docs/specs/0060-trainers-quiz/verify.md:5-17`, `docs/scope/stage2.md` (feature 61)

**Problem**: All four UI checks (AC-1 hub entry and Back; AC-2 correct, wrong, skip, finish, Again) are `[ ]`, and the "Acceptance-criteria coverage" line is a placeholder (`AC-1 … · AC-2 …`). The scope still says "Verify it [x]", and the feature is marked `done` in `index.md` before review.
**Why it matters**: The only evidence for AC-1 and the UI half of AC-2 is a command run. There is no component test (`apps/web` has no `*.test.tsx`), so the screen behaviour, including the flash above, is unverified.
**Suggested fix**: Run `/check verify` against the Mini App or PWA, tick the boxes with evidence, and fill in the coverage line. Tick "Review it" in `stage2.md` once these findings are dispositioned.

## Nits

- ⚪ `apps/web/src/features/trainers/QuizScreen.tsx:1-189`: this is the third near-copy of the trainer screen shell (header, finish card, loading card, skip/quit row), after Sprint and MateN, and `quiz-machine.ts` repeats the `mate-n-machine.ts` run lifecycle. Spec 0060 explicitly defers the refactor, so this is fine for now. Worth a `TrainerRunShell` and a generic run reducer before a fourth mode.
- ⚪ `apps/web/src/features/trainers/quiz-machine.ts:14-19`: `atMs` is required on `start`, `skip`, `quit` and `restart` but never read (there's no `startedAtMs` in `QuizState`). Drop it or use it.
- ⚪ `apps/web/src/features/trainers/QuizScreen.tsx:20-33,94-111`: the idle → start effect causes a one-frame "loading" render that borrows `auth.splashLoading` from another feature. Initializing lazily with `useState(() => reduceQuiz(createIdleQuiz(), { type: "start", … }))` removes the flash and the cross-feature key.
- ⚪ `apps/web/src/features/trainers/QuizScreen.tsx:35`: `bindClockChrome` enables closing confirmation and disables vertical swipes for an untimed quiz. This matches the sibling screens, but the name and behaviour are clock-specific; consider a `bindGameChrome` alias, or skipping closing confirmation for the quiz.
- ⚪ `apps/web/src/features/trainers/QuizScreen.tsx:132-140`: the `role="status"` element is mounted at the moment it has content, which screen readers often don't announce. Keep one persistent live region and change only its text. Also consider `role="group"` with `aria-labelledby` pointing at the prompt for the choices list.
- ⚪ `apps/web/src/features/trainers/QuizScreen.tsx:143`: choice keys change per item, so after a correct answer the focused button unmounts and keyboard focus drops to `body`. Move focus to the new prompt on advance.
- ⚪ `apps/web/src/features/trainers/quiz-bank.ts:26-30`: q-03 asserts «1200» while the real value lives in settings (`BR12.startRating`). It is hedged with «(по умолчанию)» and matches the AGENTS invariant, but it will silently drift if BR12 changes.
- ⚪ `apps/web/src/features/trainers/quiz-bank.ts`: choices aren't shuffled, so «Ещё раз» replays identical positions and can be memorized. Not required by the spec; a candidate for the "club pack" follow-up.

## Strengths

- `quiz-machine.ts` is a small pure reducer: no React, no timers, and an exhaustive `switch` with guards on `status !== "running"`. Restart on an empty bank can't loop (it returns to `idle`, and the screen restarts from a non-empty `QUIZ_BANK`).
- Boundaries are kept exactly as spec 0060 AC-4 requires. There is no `/v1`, contracts, board, engine or rating code, and Telegram chrome goes through `platform/telegram/game-chrome`, not the SDK directly.
- The bank content is accurate against the domain: invites are admin-only per ТЗ 3.2 (q-05), the starting rating is 1200 (q-03), and the chess rules (q-01/02/04/06) are correct. No real people appear.
- The hub and flow wiring is minimal and type-driven (`TrainerMode` union), and Back from the mode returns to the hub, both through `AppHeader` and through the Telegram BackButton.
- The i18n parity test was extended for the new keys.

## Test coverage

Covered: start, correct advancing to finish, wrong keeping the index and stamping `lastWrongAtMs`, mid-run skip, quit, restart → running at index 0, empty bank → finished, and basic bank shape (≥5 items, in-range `correctIndex`). All 4 tests pass locally.

Untested: skip on the last item, restart clearing counts, wrong → correct clearing the flash timestamp, no-op events outside `running`, bank id and choice uniqueness, and the four-choice Assumed shape. `QuizScreen` has no component test and its manual verification is unticked, so the flash timing and the finish-screen counts rest only on reasoning (and my Chromium timer measurement).
