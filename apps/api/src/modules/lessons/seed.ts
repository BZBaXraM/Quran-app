import { type Exercise, type LessonContent, moduleFileSchema } from "@oxu/shared";
import type { Db } from "../../db/client";
import * as repo from "./repo";
import { createResolver, isWordRef, type Resolver } from "./resolve";
import { describeText } from "./syllable";

const FILES = new URL("../../../../../data/lessons/", import.meta.url).pathname;

/** Огласовки, знаки и невидимые соединители: без них остаются буквы, из которых собрано слово. */
const MARKS = /[\p{M}\u0640\u200D]/gu;

export async function readModules() {
  const paths = await Array.fromAsync(new Bun.Glob("*.json").scan({ cwd: FILES, absolute: true }));
  const modules = await Promise.all(
    paths.map(async (path) => moduleFileSchema.parse(await Bun.file(path).json())),
  );
  return modules.sort((a, b) => a.position - b.position);
}

/** Почему упражнение неверно, или null. Правильный ответ сверяется с транскрипцией. */
export function findMistake(exercise: Exercise, resolver: Resolver): string | null {
  const { arabic, label, letters } = resolver;
  const acceptedFor = (ref: Parameters<typeof arabic>[0]) =>
    "text" in ref ? describeText(ref.text, letters).accepted : [arabic(ref).translit];
  /** Ровно один вариант верен, и это именно answer. */
  const check = (matches: boolean[], answer: number) => {
    const right = matches.flatMap((isRight, i) => (isRight ? [i] : []));
    return right.length === 1 && right[0] === answer ? null : `верные варианты: [${right}]`;
  };

  switch (exercise.type) {
    case "see_choose_translit": {
      const accepted = acceptedFor(exercise.prompt);
      const options = exercise.options.map(label);
      if (new Set(options).size !== options.length) return "варианты повторяются";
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
    case "match_forms": {
      const isPair = exercise.pairs.every((p) => p.form.replace(MARKS, "") === p.isolated);
      const isUnique = new Set(exercise.pairs.map((p) => p.isolated)).size;
      return isPair && isUnique === exercise.pairs.length ? null : "пары не совпадают";
    }
    case "build_word": {
      const built = exercise.answer.map((i) => exercise.tiles[i]).join("");
      const target = arabic(exercise.target).text.replace(MARKS, "");
      return built === target ? null : `собирается ${built}, а нужно ${target}`;
    }
    case "read_aloud":
      arabic(exercise.prompt);
      return null;
  }
}

async function assertValid(db: Db, lesson: LessonContent) {
  const resolver = await createResolver(db, lesson);
  for (const [i, exercise] of lesson.exercises.entries()) {
    const mistake = findMistake(exercise, resolver);
    if (mistake) throw new Error(`${lesson.slug}, упражнение ${i + 1}: ${mistake}`);
  }
  const known = new Set(
    resolver.letters.flatMap(({ char }) =>
      ["", "\u064E", "\u0650", "\u064F"].map(
        (mark) => describeText(char + mark, resolver.letters).key,
      ),
    ),
  );
  for (const item of lesson.items) {
    if (!known.has(item) && !isWordRef(item.replace(/^word:/, ""))) {
      throw new Error(`${lesson.slug}: неизвестная карточка ${item}`);
    }
  }
}

export async function seedLessons(db: Db) {
  const modules = await readModules();
  const lessons = modules.flatMap((module) => module.lessons);
  for (const lesson of lessons) await assertValid(db, lesson);
  await repo.saveModules(db, modules);
  return { modules: modules.length, lessons: lessons.length };
}
