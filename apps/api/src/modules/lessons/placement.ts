import { createHash } from "node:crypto";
import { type Exercise, PLACEMENT_QUESTIONS } from "@oxu/shared";

type Question = Extract<Exercise, { type: "see_choose_translit" | "translit_choose_arabic" }>;

/**
 * Вопросы теста выбирает id попытки: один и тот же id всегда даёт те же вопросы в том же порядке,
 * поэтому хранить начатый тест не нужно. Берём только выбор из вариантов: в остальных типах
 * правильный ответ виден из самого задания.
 */
export function pickQuestions(exercises: Exercise[], id: string): Question[] {
  const unique = new Map<string, Question>();
  for (const exercise of exercises) {
    if (exercise.type !== "see_choose_translit" && exercise.type !== "translit_choose_arabic") {
      continue;
    }
    unique.set(JSON.stringify([exercise.type, exercise.prompt]), exercise);
  }
  const rank = (key: string) => createHash("sha256").update(`${id}:${key}`).digest("hex");
  return [...unique]
    .map(([key, question]) => ({ question, rank: rank(key) }))
    .sort((a, b) => (a.rank < b.rank ? -1 : 1))
    .slice(0, PLACEMENT_QUESTIONS)
    .map(({ question }) => question);
}
