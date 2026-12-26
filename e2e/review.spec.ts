import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { deleteAccount, signUp, useOwnIp } from "./account";

test.beforeEach(({ context }) => useOwnIp(context));

/** Урок здесь проходим запросом: сам урок проверен в course.spec.ts. */
async function passFirstLesson(page: Page) {
  const [lesson] = JSON.parse(readFileSync("data/lessons/1-herfler.json", "utf8")).lessons;
  const right = (lesson.exercises as { answer?: number }[]).map((e, i) => [i, e.answer ?? true]);
  const res = await page.request.post(`/api/v1/lessons/${lesson.slug}/attempts`, {
    data: { id: crypto.randomUUID(), answers: Object.fromEntries(right) },
  });
  expect((await res.json()).passed).toBe(true);
}

const left = (page: Page, count: number) =>
  expect(page.getByText(`Qalıb: ${count}`, { exact: true })).toBeVisible();
async function rate(page: Page, name: string) {
  await page.getByRole("button", { name: "Göstər" }).click();
  await page.getByRole("button", { name, exact: true }).click();
}

test("панель и повторение: от первого урока до пустой очереди", async ({ page }) => {
  await page.goto("/qeydiyyat");
  await signUp(page);
  await expect(page).toHaveURL("/panel");
  await expect(page.getByText("0 gün")).toBeVisible();
  await expect(page.getByText("Bu gün üçün kart yoxdur")).toBeVisible();
  await expect(page.getByRole("link", { name: /Növbəti dərs.*əlif, bə/ })).toBeVisible();

  await passFirstLesson(page);
  await page.reload();
  await expect(page.getByText("1 gün")).toBeVisible();
  await expect(page.getByRole("link", { name: /Növbəti dərs.*cim, ḥa/ })).toBeVisible();
  await page.getByRole("link", { name: /4 kart/ }).click();

  await left(page, 4);
  await expect(page.getByRole("main")).not.toContainText("əlif"); // ответ скрыт до нажатия
  await page.getByRole("button", { name: "Göstər" }).click();
  await expect(page.getByRole("main")).toContainText("əlif");
  await page.getByRole("button", { name: "Unutdum" }).click();
  await left(page, 4); // забытая карточка вернулась в конец очереди
  for (const count of [3, 2, 1]) {
    await rate(page, "Asan");
    await left(page, count);
  }

  // Сбой сети: оценка остаётся на экране, повтор отправляет тот же id.
  const ids: string[] = [];
  await page.route("**/api/v1/reviews/*", (route) => {
    ids.push(route.request().postDataJSON().id);
    return ids.length === 1 ? route.abort() : route.continue();
  });
  await rate(page, "Asan");
  await expect(page.getByText("Serverə qoşulmaq alınmadı")).toBeVisible();
  await page.getByRole("button", { name: "Asan" }).click();
  await expect(page.getByText("Təkrarlanan kartlar: 5")).toBeVisible();
  expect(new Set(ids).size).toBe(1);

  await page.getByRole("link", { name: "Panelə qayıt" }).click();
  await expect(page.getByText("Bu gün üçün kart yoxdur")).toBeVisible();
  await page.goto("/tekrar");
  await expect(page.getByText("Kartlar dərsləri keçdikcə yaranır")).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL("/panel");
  await deleteAccount(page);
});

test("гостю панель и повторение предлагают войти", async ({ page }) => {
  for (const path of ["/panel", "/tekrar"]) {
    await page.goto(path);
    await expect(page).toHaveURL(`/giris?next=${path}`);
  }
});
