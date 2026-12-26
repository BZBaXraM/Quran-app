import {
  type ArabicRef,
  type ArabicView,
  type Clip,
  type Exercise,
  type ExerciseView,
  type LessonContent,
  type Letter,
  wordRefSchema,
} from "@oxu/shared";
import type { Db } from "../../db/client";
import { listLetters } from "../letters/repo";
import { RECITER } from "../quran/import/service";
import * as repo from "./repo";
import { describeText, RefError } from "./syllable";
import type { QuranWord } from "./tajweed";

export { RefError };

export const isWordRef = (value: string) => wordRefSchema.safeParse(value).success;

function refsOf(exercise: Exercise): (ArabicRef | string)[] {
  switch (exercise.type) {
    case "listen_choose":
      return exercise.options;
    case "see_choose_translit":
    case "translit_choose_arabic":
      return [exercise.prompt, ...exercise.options];
    case "build_word":
      return [exercise.target];
    case "choose_rule":
    case "read_aloud":
      return [exercise.prompt];
    case "match_forms":
      return [];
  }
}

/** Все ссылки урока на буквы, слоги и слова. */
export function lessonRefs({ exercises, intro = [], extra = [] }: ResolverInput): ArabicRef[] {
  const refs = exercises.flatMap(refsOf).flatMap((ref) => {
    if (typeof ref !== "string") return [ref];
    return isWordRef(ref) ? [{ word: ref }] : [];
  });
  return [...refs, ...intro.flatMap((card) => card.examples), ...extra];
}

export type Resolver = {
  letters: Letter[];
  arabic: (ref: ArabicRef) => ArabicView;
  /** Строка транскрипции из файла: сама подпись или ссылка на слово. */
  label: (value: string) => string;
  uploaded: (key: string) => Clip | null;
  /** Слова по ссылке вместе со знаками остановки. */
  wordsOf: (ref: string) => QuranWord[];
};

type ResolverInput = {
  exercises: Exercise[];
  intro?: LessonContent["intro"];
  extra?: ArabicRef[];
};

/** Одним проходом собирает из базы всё, на что ссылаются упражнения. */
export async function createResolver(
  db: Db,
  input: ResolverInput,
  audioBaseUrl?: string,
): Promise<Resolver> {
  const refs = lessonRefs(input);
  const letters = await listLetters(db);
  const textKeys = refs.flatMap((ref) =>
    "text" in ref ? [describeText(ref.text, letters).key] : [],
  );
  const listenKeys = input.exercises.flatMap((e) =>
    e.type === "listen_choose" ? [e.audioKey] : [],
  );
  const wordRefs = refs.flatMap((ref) => ("word" in ref ? [ref.word] : []));
  const [rows, paths] = await Promise.all([
    repo.findWords(db, wordRefs, RECITER.key),
    repo.findAudioPaths(db, [...new Set([...textKeys, ...listenKeys])]),
  ]);
  const words = new Map(rows.map((row) => [row.ref, row]));
  const audioBase = audioBaseUrl?.replace(/\/+$/, "");

  /** "1:2:1" это одно слово, "1:2:1-4" слова с первого по четвёртое. */
  const wordsOf = (ref: string) => {
    const [, ayah, from, to = from] = ref.match(/^(\d+:\d+):(\d+)(?:-(\d+))?$/) ?? [];
    const count = Number(to) - Number(from) + 1;
    if (!(count >= 1)) throw new RefError(ref);
    return Array.from({ length: count }, (_, i) => {
      const word = words.get(`${ayah}:${Number(from) + i}`);
      if (!word) throw new RefError(ref);
      return word;
    });
  };
  for (const ref of wordRefs) wordsOf(ref);

  const uploaded = (key: string): Clip | null => {
    const path = paths.get(key);
    return path ? { url: `/api/v1/audio/${path}` } : null;
  };
  const translitOf = (ref: string) =>
    wordsOf(ref)
      .map((word) => word.translit)
      .join(" ");
  const textOf = (ref: string) => {
    const [first, ...rest] = wordsOf(ref);
    if (first && rest.length === 0) return first.text;
    // Знаки остановки показываем там же, где они стоят в аяте.
    return wordsOf(ref)
      .flatMap((word) => [word.leadingMark, word.text, word.trailingMark])
      .filter(Boolean)
      .join(" ");
  };
  const clipOf = (ref: string): Clip | null => {
    const [first] = wordsOf(ref);
    const last = wordsOf(ref).at(-1);
    const segment = (at?: number) => first?.timing?.find(([position]) => position === at);
    const startMs = segment(first?.position)?.[1];
    const endMs = segment(last?.position)?.[2];
    if (!audioBase || !first?.audioPath || startMs === undefined || endMs === undefined) {
      return null;
    }
    return { url: `${audioBase}/${first.audioPath}`, startMs, endMs };
  };

  return {
    letters,
    uploaded,
    wordsOf,
    label: (value) => (isWordRef(value) ? translitOf(value) : value),
    arabic: (ref) => {
      if ("text" in ref) {
        const { key, translit } = describeText(ref.text, letters);
        return { text: ref.text, translit, audio: uploaded(key) };
      }
      return { text: textOf(ref.word), translit: translitOf(ref.word), audio: clipOf(ref.word) };
    },
  };
}

/** null: listen_choose без загруженного аудио пропускается и в балл не входит. */
export function toView(exercise: Exercise, resolver: Resolver): ExerciseView | null {
  const { arabic, label, uploaded } = resolver;
  switch (exercise.type) {
    case "listen_choose": {
      const audio = uploaded(exercise.audioKey);
      if (!audio) return null;
      const { type, answer, options } = exercise;
      return { type, audio, answer, options: options.map(arabic) };
    }
    case "see_choose_translit":
      return {
        ...exercise,
        prompt: arabic(exercise.prompt),
        options: exercise.options.map(label),
      };
    case "translit_choose_arabic":
      return {
        ...exercise,
        prompt: label(exercise.prompt),
        options: exercise.options.map(arabic),
      };
    case "build_word":
      return { ...exercise, target: arabic(exercise.target) };
    case "choose_rule":
    case "read_aloud":
      return { ...exercise, prompt: arabic(exercise.prompt) };
    case "match_forms":
      return exercise;
  }
}
