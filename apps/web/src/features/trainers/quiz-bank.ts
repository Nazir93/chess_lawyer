import type { QuizItem } from "./quiz-types.js";

/**
 * Assumed quiz bank (spec 0060): ids and answer index only.
 * Prompts/choices are MessageKeys in `@lcc/i18n` (AC-4). Replace with club pack later.
 */
export const QUIZ_BANK: readonly QuizItem[] = [
  {
    id: "q-01",
    promptKey: "trainers.quizItems.q01.prompt",
    choiceKeys: [
      "trainers.quizItems.q01.c0",
      "trainers.quizItems.q01.c1",
      "trainers.quizItems.q01.c2",
      "trainers.quizItems.q01.c3",
    ],
    correctIndex: 2,
  },
  {
    id: "q-02",
    promptKey: "trainers.quizItems.q02.prompt",
    choiceKeys: [
      "trainers.quizItems.q02.c0",
      "trainers.quizItems.q02.c1",
      "trainers.quizItems.q02.c2",
      "trainers.quizItems.q02.c3",
    ],
    correctIndex: 1,
  },
  {
    id: "q-03",
    promptKey: "trainers.quizItems.q03.prompt",
    choiceKeys: [
      "trainers.quizItems.q03.c0",
      "trainers.quizItems.q03.c1",
      "trainers.quizItems.q03.c2",
      "trainers.quizItems.q03.c3",
    ],
    correctIndex: 1,
  },
  {
    id: "q-04",
    promptKey: "trainers.quizItems.q04.prompt",
    choiceKeys: [
      "trainers.quizItems.q04.c0",
      "trainers.quizItems.q04.c1",
      "trainers.quizItems.q04.c2",
      "trainers.quizItems.q04.c3",
    ],
    correctIndex: 2,
  },
  {
    id: "q-05",
    promptKey: "trainers.quizItems.q05.prompt",
    choiceKeys: [
      "trainers.quizItems.q05.c0",
      "trainers.quizItems.q05.c1",
      "trainers.quizItems.q05.c2",
      "trainers.quizItems.q05.c3",
    ],
    correctIndex: 1,
  },
  {
    id: "q-06",
    promptKey: "trainers.quizItems.q06.prompt",
    choiceKeys: [
      "trainers.quizItems.q06.c0",
      "trainers.quizItems.q06.c1",
      "trainers.quizItems.q06.c2",
      "trainers.quizItems.q06.c3",
    ],
    correctIndex: 0,
  },
];
