import type { ArabicRef, Exercise, Rule } from "@oxu/shared";

/**
 * Упражнение в виде полей редактора. Все типы сводятся к одному набору: вопрос, строки
 * (варианты, буквы или пары) и номера верных строк, считая с единицы.
 */
export type ExerciseForm = {
  type: Exercise["type"];
  prompt: string;
  lines: string;
  answer: string;
};

export const EXERCISE_TYPES: Exercise["type"][] = [
  "see_choose_translit",
  "translit_choose_arabic",
  "listen_choose",
  "choose_rule",
  "match_forms",
  "build_word",
  "read_aloud",
];

export const hasPrompt = (type: Exercise["type"]) => type !== "match_forms";
export const hasLines = (type: Exercise["type"]) => type !== "read_aloud";
export const hasAnswer = (type: Exercise["type"]) => hasLines(type) && type !== "match_forms";

const WORD_REF = /^\d+:\d+:\d+(-\d+)?$/;

export const refToText = (ref: ArabicRef) => ("word" in ref ? ref.word : ref.text);
export const textToRef = (text: string): ArabicRef =>
  WORD_REF.test(text) ? { word: text } : { text };

/** Непустые строки без пробелов по краям. */
export const splitLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

export function toForm(exercise: Exercise): ExerciseForm {
  const { type } = exercise;
  const form = (prompt: string, lines: string[], answer: number[]) => ({
    type,
    prompt,
    lines: lines.join("\n"),
    answer: answer.map((i) => i + 1).join(" "),
  });
  switch (exercise.type) {
    case "see_choose_translit":
      return form(refToText(exercise.prompt), exercise.options, [exercise.answer]);
    case "choose_rule":
      return form(exercise.prompt.word, exercise.options, [exercise.answer]);
    case "translit_choose_arabic":
      return form(exercise.prompt, exercise.options.map(refToText), [exercise.answer]);
    case "listen_choose":
      return form(exercise.audioKey, exercise.options.map(refToText), [exercise.answer]);
    case "build_word":
      return form(refToText(exercise.target), exercise.tiles, exercise.answer);
    case "match_forms":
      return form(
        "",
        exercise.pairs.map((pair) => `${pair.isolated} ${pair.form}`),
        [],
      );
    case "read_aloud":
      return form(refToText(exercise.prompt), [], []);
  }
}

/** Сервер проверяет результат: незаполненное поле даст ошибку, а не пустое упражнение. */
export function fromForm({ type, prompt: rawPrompt, lines, answer }: ExerciseForm): Exercise {
  const prompt = rawPrompt.trim();
  const options = splitLines(lines);
  const numbers = answer
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => Number(n) - 1);
  const [first = -1] = numbers;
  switch (type) {
    case "see_choose_translit":
      return { type, prompt: textToRef(prompt), options, answer: first };
    case "choose_rule":
      return { type, prompt: { word: prompt }, options: options as Rule[], answer: first };
    case "translit_choose_arabic":
      return { type, prompt, options: options.map(textToRef), answer: first };
    case "listen_choose":
      return { type, audioKey: prompt, options: options.map(textToRef), answer: first };
    case "build_word":
      return { type, target: textToRef(prompt), tiles: options, answer: numbers };
    case "match_forms":
      return {
        type,
        pairs: options.map((line) => {
          const [isolated = "", form = ""] = line.split(/\s+/);
          return { isolated, form };
        }),
      };
    case "read_aloud":
      return { type, prompt: textToRef(prompt) };
  }
}
