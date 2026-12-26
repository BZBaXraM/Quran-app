import { type Answer, type ExerciseView, isCorrect, scoreOf } from "@oxu/shared";

export type Item = { key: string; exercise: ExerciseView };

export type Progress = {
  /** Ключи упражнений по порядку показа. Ошибочное добавляется в конец один раз. */
  queue: string[];
  at: number;
  /** Ответы с первой попытки: только они идут в балл. */
  first: Record<string, Answer>;
  /** Ответ на текущее упражнение, пока ученик смотрит разбор. */
  current: Answer | undefined;
};

export const startProgress = (items: Item[]): Progress => ({
  queue: items.map((item) => item.key),
  at: 0,
  first: {},
  current: undefined,
});

export function answer(state: Progress, exercise: ExerciseView, given: Answer): Progress {
  const key = state.queue[state.at];
  if (key === undefined || state.current !== undefined) return state;
  if (key in state.first) return { ...state, current: given };
  // read_aloud в балл не входит, но «Səhv etdim» тоже повод повторить.
  const isWrong = isCorrect(exercise, given) === false || given === false;
  return {
    ...state,
    current: given,
    first: { ...state.first, [key]: given },
    queue: isWrong ? [...state.queue, key] : state.queue,
  };
}

export const next = (state: Progress): Progress => ({
  ...state,
  at: state.at + 1,
  current: undefined,
});

export const localScore = (items: Item[], first: Progress["first"]) =>
  scoreOf(items.map(({ key, exercise }) => isCorrect(exercise, first[key])));
