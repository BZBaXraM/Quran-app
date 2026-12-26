import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { deleteAccount, signUp, useOwnIp } from "./account";

type FileExercise = {
  type: string;
  prompt?: string | { text: string };
  options?: (string | { text: string })[];
  pairs?: unknown[];
  answer?: number | number[];
};
type FileLesson = { slug: string; intro: unknown[]; exercises: FileExercise[] };

const readLessons = (file: string): FileLesson[] =>
  JSON.parse(readFileSync(`data/lessons/${file}.json`, "utf8")).lessons;
const letters = readLessons("1-herfler");
const forms = readLessons("2-formalar");

test.beforeEach(({ context }) => useOwnIp(context));

const proceed = (page: Page) => page.getByRole("button", { name: "Davam et" }).click();

async function skipIntro(page: Page, lesson: FileLesson) {
  for (let i = 1; i < lesson.intro.length; i++) await proceed(page);
  await page.getByRole("button", { name: "Tapşırıqlara keç" }).click();
}

async function solve(page: Page, exercise: FileExercise) {
  if (exercise.type === "read_aloud") {
    await page.getByRole("button", { name: "Göstər" }).click();
    await page.getByRole("button", { name: "Düz oxudum" }).click();
  } else if (exercise.type === "match_forms") {
    for (const i of exercise.pairs?.keys() ?? []) await page.locator(`[data-form="${i}"]`).click();
    await page.getByRole("button", { name: "Yoxla" }).click();
  } else if (Array.isArray(exercise.answer)) {
    for (const i of exercise.answer) await page.locator(`[data-tile="${i}"]`).click();
    await page.getByRole("button", { name: "Yoxla" }).click();
  } else {
    await page.locator(`[data-option="${exercise.answer}"]`).click();
  }
  if (exercise.type !== "read_aloud") {
    await expect(page.getByText("Düzdür", { exact: true })).toBeVisible();
  }
}

/** Проходит урок; первое упражнение при необходимости сначала неверно. */
async function passLesson(page: Page, lesson: FileLesson, { mistake = false } = {}) {
  await skipIntro(page, lesson);
  // Аудио букв ещё нет, поэтому listen_choose не показывается.
  const [first, ...rest] = lesson.exercises.filter((e) => e.type !== "listen_choose");
  if (!first) throw new Error("Пустой урок");
  if (mistake) {
    await page.locator(`[data-option="${first.answer === 0 ? 1 : 0}"]`).click();
    await expect(page.getByText(/Səhvdir. Düzgün cavab/)).toBeVisible();
  } else {
    await solve(page, first);
  }
  await expect(page.getByRole("button", { name: "Davam et" })).toBeFocused();
  await proceed(page);
  for (const exercise of rest) {
    await solve(page, exercise);
    await proceed(page);
  }
  if (mistake) {
    await solve(page, first); // ошибочное вернулось в конце
    await proceed(page);
  }
}

const lessonAt = (lessons: FileLesson[], i: number) => {
  const lesson = lessons[i];
  if (!lesson) throw new Error(`Нет урока ${i}`);
  return lesson;
};

test("новый ученик проходит урок 1 с одной ошибкой и открывает урок 2", async ({ page }) => {
  await page.goto("/qeydiyyat?next=/kurs");
  await signUp(page);
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /cim, ḥa, xa/ })).toHaveCount(0);
  await main.getByRole("link", { name: /əlif, bə/ }).click();
  await expect(page.getByRole("navigation")).toHaveCount(0); // урок на весь экран
  await passLesson(page, lessonAt(letters, 0), { mistake: true });
  await expect(page.getByText("88%")).toBeVisible();
  await page.getByRole("link", { name: /Növbəti dərs/ }).click();
  await expect(page).toHaveURL("/kurs/herfler-2");
  await expect(page.getByRole("heading", { name: "Nöqtələrə baxın" })).toBeVisible();

  await page.getByRole("link", { name: "Dərsi bağla" }).click();
  await expect(main.getByRole("link", { name: /əlif, bə.*Keçilib/ })).toBeVisible();
  await expect(main.getByRole("link", { name: /cim, ḥa, xa.*Açıqdır/ })).toBeVisible();

  await page.goto("/kurs/herfler-3");
  await expect(page.getByText("Bu dərs hələ bağlıdır")).toBeVisible();
  await deleteAccount(page);
});

test("гость проходит первый урок, дальше нужна регистрация", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Başla" }).click();
  await page.getByRole("link", { name: /əlif, bə/ }).click();
  await passLesson(page, lessonAt(letters, 0));
  await expect(page.getByText("100%")).toBeVisible();
  await expect(page.getByText("Nəticəni saxlamaq")).toBeVisible();
  await page.goto("/kurs/herfler-2");
  await expect(page).toHaveURL("/giris?next=%2Fkurs%2Fherfler-2");
});

test("тест открывает следующий модуль; там работают формы букв и сборка слова", async ({
  page,
}) => {
  const textOf = (value: string | { text: string }) =>
    typeof value === "string" ? value : value.text;
  const right = new Map<string, Set<string>>();
  for (const { prompt, options, answer } of letters.flatMap((lesson) => lesson.exercises)) {
    if (!prompt || !options || typeof answer !== "number") continue;
    const key = textOf(prompt);
    right.set(key, (right.get(key) ?? new Set()).add(textOf(options[answer] ?? "")));
  }

  await page.goto("/qeydiyyat?next=/kurs");
  await signUp(page);
  await page.getByRole("link", { name: "Modulu testlə keç" }).click();
  await page.getByRole("button", { name: "Tapşırıqlara keç" }).click();
  for (let i = 0; i < 15; i++) {
    await expect(page.getByRole("progressbar")).toHaveAttribute("value", String(i));
    const title = (await page.getByRole("heading").textContent()) ?? "";
    const prompt =
      title.match(/«(.+)»/)?.[1] ?? (await page.locator("main > .arabic").textContent()) ?? "";
    const options = await page.locator("[data-option]").allTextContents();
    const index = options.findIndex((option) => right.get(prompt)?.has(option));
    await page.locator(`[data-option="${index}"]`).click();
  }
  await expect(page.getByText("Modulu keçdiniz!")).toBeVisible();
  await expect(page.getByText("100%")).toBeVisible();
  await page.getByRole("link", { name: /Növbəti dərs/ }).click();
  await expect(page).toHaveURL("/kurs/formalar-1");
  await passLesson(page, lessonAt(forms, 0));
  await expect(page.getByText("Dərsi keçdiniz!")).toBeVisible();
  await deleteAccount(page);
});

test("если результат не сохранился, повтор отправляет ту же попытку", async ({ page }) => {
  await page.goto("/qeydiyyat?next=/kurs/herfler-1");
  await signUp(page);
  const ids: string[] = [];
  let isOnline = false;
  await page.route("**/attempts", (route) => {
    ids.push(route.request().postDataJSON().id);
    return isOnline ? route.continue() : route.abort();
  });
  await passLesson(page, lessonAt(letters, 0));
  await expect(page.getByText("Serverə qoşulmaq alınmadı")).toBeVisible({ timeout: 10_000 });
  isOnline = true;
  await page.getByRole("button", { name: "Yenidən cəhd et" }).click();
  await expect(page.getByText("Dərsi keçdiniz!")).toBeVisible();
  expect(new Set(ids).size).toBe(1);
  await deleteAccount(page);
});
