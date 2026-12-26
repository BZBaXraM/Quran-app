import type { Answer, Exercise, ExerciseView } from "./course";

// Без Zod: этот файл попадает в браузер. Клиент по нему показывает верно или неверно сразу,
// а результат, который открывает урок, считает сервер.

export const LESSON_PASS_PERCENT = 80;
export const PLACEMENT_PASS_PERCENT = 90;
export const PLACEMENT_QUESTIONS = 15;

/** null: упражнение в балл не входит. */
export function isCorrect(exercise: Exercise | ExerciseView, answer: Answer | undefined) {
  switch (exercise.type) {
    case "read_aloud":
      return null;
    case "match_forms":
      return (
        Array.isArray(answer) &&
        answer.length === exercise.pairs.length &&
        answer.every((form, i) => form === i)
      );
    case "build_word": {
      // Сравниваем буквы, а не номера плиток: одинаковые буквы взаимозаменяемы.
      const spell = (tiles: number[]) => tiles.map((i) => exercise.tiles[i]).join(" ");
      const isReused = Array.isArray(answer) && new Set(answer).size !== answer.length;
      return Array.isArray(answer) && !isReused && spell(answer) === spell(exercise.answer);
    }
    default:
      return answer === exercise.answer;
  }
}

/** Балл в процентах, вниз: 79,9 % это ещё не 80. Пропущенный ответ неверный. */
export function scoreOf(results: (boolean | null)[]): number {
  const graded = results.filter((result) => result !== null);
  if (graded.length === 0) return 0;
  return Math.floor((graded.filter(Boolean).length * 100) / graded.length);
}
