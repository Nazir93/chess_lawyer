import type { MessageKey } from "@lcc/i18n";

/** Assumed multiple choice quiz item (spec 0060). Copy lives in `@lcc/i18n`. */
export type QuizItem = {
  id: string;
  promptKey: MessageKey;
  choiceKeys: readonly MessageKey[];
  correctIndex: number;
};
