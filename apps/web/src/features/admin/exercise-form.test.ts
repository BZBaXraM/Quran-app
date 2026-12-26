import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import type { LessonContent } from "@oxu/shared";
import { fromForm, toForm } from "./exercise-form";

const DIR = new URL("../../../../../data/lessons/", import.meta.url);
const lessons: LessonContent[] = readdirSync(DIR).flatMap(
  (file) => JSON.parse(readFileSync(new URL(file, DIR), "utf8")).lessons,
);

test("редактор не меняет ни одного упражнения из файлов", () => {
  const exercises = lessons.flatMap((lesson) => lesson.exercises);
  expect(new Set(exercises.map((e) => e.type)).size).toBe(7);
  for (const exercise of exercises) expect(fromForm(toForm(exercise))).toEqual(exercise);
});

test("пустой ответ не превращается в первый вариант", () => {
  const form = { type: "see_choose_translit", prompt: "1:1:1", lines: "a\nb", answer: "" } as const;
  expect(fromForm(form)).toMatchObject({ answer: -1 });
});
