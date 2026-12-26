import type { Exercise, LessonInput, LessonProblem } from "@oxu/shared";
import type { Db } from "../../db/client";
import { createResolver, RefError, type Resolver } from "./resolve";
import { audioKeys, describeText } from "./syllable";
import { rulesOf } from "./tajweed";

/** Огласовки, знаки и невидимые соединители: без них остаются буквы, из которых собрано слово. */
const MARKS = /[\p{M}\u0640\u200D]/gu;

/** Почему упражнение неверно, или null. Правильный ответ сверяется с транскрипцией и текстом. */
export function findMistake(exercise: Exercise, resolver: Resolver): LessonProblem | null {
  const { arabic, label, letters, wordsOf } = resolver;
  const acceptedFor = (ref: Parameters<typeof arabic>[0]) =>
    "text" in ref ? describeText(ref.text, letters).accepted : [arabic(ref).translit];
  /** Ровно один вариант верен, и это именно answer. */
  const check = (matches: boolean[], answer: number) => {
    const right = matches.flatMap((isRight, i) => (isRight ? [i] : []));
    return right.length === 1 && right[0] === answer ? null : "answer";
  };

  switch (exercise.type) {
    case "see_choose_translit": {
      const accepted = acceptedFor(exercise.prompt);
      const options = exercise.options.map(label);
      if (new Set(options).size !== options.length) return "duplicates";
      return check(
        options.map((option) => accepted.includes(option)),
        exercise.answer,
      );
    }
    case "translit_choose_arabic": {
      const prompt = label(exercise.prompt);
      return check(
        exercise.options.map((ref) => acceptedFor(ref).includes(prompt)),
        exercise.answer,
      );
    }
    case "listen_choose":
      return check(
        exercise.options.map(
          (ref) => "text" in ref && describeText(ref.text, letters).key === exercise.audioKey,
        ),
        exercise.answer,
      );
    case "choose_rule": {
      if (new Set(exercise.options).size !== exercise.options.length) return "duplicates";
      const rules = rulesOf(wordsOf(exercise.prompt.word));
      return check(
        exercise.options.map((rule) => rules.has(rule)),
        exercise.answer,
      );
    }
    case "match_forms": {
      const isPair = exercise.pairs.every((p) => p.form.replace(MARKS, "") === p.isolated);
      const isUnique = new Set(exercise.pairs.map((p) => p.isolated)).size;
      return isPair && isUnique === exercise.pairs.length ? null : "pairs";
    }
    case "build_word": {
      const built = exercise.answer.map((i) => exercise.tiles[i]).join("");
      const target = arabic(exercise.target).text.replace(MARKS, "");
      return built === target ? null : "build";
    }
    case "read_aloud":
      return null;
  }
}

/** exercise: номер с единицы, null, если ошибка не в упражнении. value: ссылка, которой нет. */
export type FoundProblem = {
  problem: LessonProblem;
  exercise: number | null;
  value: string | null;
};

/** Первая ошибка урока или null. Ссылки проверяются все: в объяснении, ответах и карточках. */
export async function findProblem(db: Db, lesson: LessonInput): Promise<FoundProblem | null> {
  try {
    const items = lesson.items.filter((item) => item.startsWith("word:"));
    const extra = items.map((item) => ({ word: item.slice("word:".length) }));
    const resolver = await createResolver(db, { ...lesson, extra });
    const keys = audioKeys(resolver.letters);
    const unknown = lesson.items.find((item) => !item.startsWith("word:") && !keys.has(item));
    if (unknown) throw new RefError(unknown);
    for (const [i, exercise] of lesson.exercises.entries()) {
      const problem = findMistake(exercise, resolver);
      if (problem) return { problem, exercise: i + 1, value: null };
    }
    return null;
  } catch (err) {
    if (err instanceof RefError) return { problem: "ref", exercise: null, value: err.ref };
    throw err;
  }
}
