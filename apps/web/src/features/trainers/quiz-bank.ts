import type { QuizItem } from "./quiz-types.js";

/**
 * Assumed fictional quiz bank (spec 0060).
 * Chess rules and club-term trivia; no real people. Replace with club pack later.
 */
export const QUIZ_BANK: readonly QuizItem[] = [
  {
    id: "q-01",
    prompt: "Сколько клеток на шахматной доске?",
    choices: ["32", "48", "64", "100"],
    correctIndex: 2,
  },
  {
    id: "q-02",
    prompt: "Как ходит конь?",
    choices: [
      "По диагонали на любое число клеток",
      "Буквой «Г»: 2+1",
      "На одну клетку в любую сторону",
      "Только вперёд на две клетки",
    ],
    correctIndex: 1,
  },
  {
    id: "q-03",
    prompt: "Стартовый LCC Rating в клубе (по умолчанию)?",
    choices: ["1000", "1200", "1500", "2000"],
    correctIndex: 1,
  },
  {
    id: "q-04",
    prompt: "Что означает результат «½» в партии?",
    choices: ["Победа белых", "Победа чёрных", "Ничья", "Неявка"],
    correctIndex: 2,
  },
  {
    id: "q-05",
    prompt: "Кто в MVP клуба может приглашать новых кандидатов?",
    choices: [
      "Любой активный член",
      "Только администрация",
      "Победитель последнего турнира",
      "Организатор любого мероприятия",
    ],
    correctIndex: 1,
  },
  {
    id: "q-06",
    prompt: "Рокировка невозможна, если…",
    choices: [
      "Король уже ходил",
      "На доске меньше 16 фигур",
      "Играют блиц",
      "Ход чёрных",
    ],
    correctIndex: 0,
  },
];
