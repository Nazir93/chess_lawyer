/** Assumed multiple choice quiz item (spec 0060). */
export type QuizItem = {
  id: string;
  /** i18n key under trainers.quiz.* or plain RU string in Assumed bank */
  prompt: string;
  choices: readonly string[];
  correctIndex: number;
};
