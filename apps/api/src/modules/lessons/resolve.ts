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
import { describeText } from "./syllable";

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
    case "read_aloud":
      return [exercise.prompt];
    case "match_forms":
      return [];
  }
}

export type Resolver = {
  letters: Letter[];
  arabic: (ref: ArabicRef) => ArabicView;
  /** Строка транскрипции из файла: сама подпись или ссылка на слово. */
  label: (value: string) => string;
  uploaded: (key: string) => Clip | null;
};

type ResolverInput = {
  exercises: Exercise[];
  intro?: LessonContent["intro"];
  extra?: ArabicRef[];
};

/** Одним проходом собирает из базы всё, на что ссылаются упражнения. */
export async function createResolver(
  db: Db,
  { exercises, intro = [], extra = [] }: ResolverInput,
  audioBaseUrl?: string,
): Promise<Resolver> {
  const refs = [...exercises.flatMap(refsOf), ...intro.flatMap((card) => card.examples), ...extra];
  const wordRefs = refs.flatMap((ref) => {
    if (typeof ref === "string") return isWordRef(ref) ? [ref] : [];
    return "word" in ref ? [ref.word] : [];
  });
  const letters = await listLetters(db);
  const textKeys = refs.flatMap((ref) =>
    typeof ref === "object" && "text" in ref ? [describeText(ref.text, letters).key] : [],
  );
  const listenKeys = exercises.flatMap((e) => (e.type === "listen_choose" ? [e.audioKey] : []));
  const [rows, paths] = await Promise.all([
    repo.findWords(db, wordRefs, RECITER.key),
    repo.findAudioPaths(db, [...new Set([...textKeys, ...listenKeys])]),
  ]);
  const words = new Map(rows.map((row) => [row.ref, row]));
  const audioBase = audioBaseUrl?.replace(/\/+$/, "");

  const wordOf = (ref: string) => {
    const word = words.get(ref);
    if (!word) throw new Error(`Нет слова ${ref}`);
    return word;
  };
  const uploaded = (key: string): Clip | null => {
    const path = paths.get(key);
    return path ? { url: `/api/v1/audio/${path}` } : null;
  };

  return {
    letters,
    uploaded,
    label: (value) => (isWordRef(value) ? wordOf(value).translit : value),
    arabic: (ref) => {
      if ("text" in ref) {
        const { key, translit } = describeText(ref.text, letters);
        return { text: ref.text, translit, audio: uploaded(key) };
      }
      const { text, translit, audioPath, timing, position } = wordOf(ref.word);
      const [, startMs, endMs] = timing?.find(([at]) => at === position) ?? [];
      const hasClip = audioBase && audioPath && startMs !== undefined && endMs !== undefined;
      const audio = hasClip ? { url: `${audioBase}/${audioPath}`, startMs, endMs } : null;
      return { text, translit, audio };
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
    case "read_aloud":
      return { ...exercise, prompt: arabic(exercise.prompt) };
    case "match_forms":
      return exercise;
  }
}
