import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import { deleteAccount, signUp, useOwnIp } from "./account";

test.beforeEach(({ context }) => useOwnIp(context));

async function signUpAdmin(page: Page) {
  await page.goto("/qeydiyyat");
  const email = await signUp(page);
  execFileSync("bun", ["run", "admin:grant", email], { stdio: "pipe" });
}

test("правка слова сразу видна на странице суры, отмена тоже", async ({ page, browser }, info) => {
  // Проекты идут параллельно на одной базе: у каждого своя сура.
  const surah = info.project.name === "360" ? 109 : 111;
  const guest = await browser.newPage();
  const word = guest.locator('[data-word="1:1"] .translit-full');
  await guest.goto(`/quran/${surah}`);
  const original = (await word.textContent()) ?? "";
  expect(original).not.toBe("");

  await signUpAdmin(page);
  await page.goto("/parametrler");
  await page.getByRole("link", { name: "İdarəetmə" }).click();
  await page.getByRole("link", { name: "Transkripsiya" }).click();
  await page.getByLabel("Surə:ayə").fill(`${surah}:1`);
  await page.getByRole("button", { name: "Aç" }).click();
  const input = page.getByLabel("Dəqiq transkripsiya").first();
  await expect(input).toHaveValue(original);
  try {
    await input.fill("sınaq");
    await page.getByRole("button", { name: "Yadda saxla" }).first().click();
    await expect(page.getByText("Məlumat düzgün deyil.")).toBeVisible(); // «ı» в транскрипции нет
    await input.fill("test");
    await page.getByRole("button", { name: "Yadda saxla" }).first().click();
    await expect(page.getByText("Düzəliş edilib")).toBeVisible();
    await guest.reload();
    await expect(word).toHaveText("test");
  } finally {
    await page.getByRole("button", { name: "Alqoritmin variantına qayıt" }).click();
    await expect(page.getByText("Düzəliş edilib")).toBeHidden();
  }
  await guest.reload();
  await expect(word).toHaveText(original);
  await guest.close();
  await deleteAccount(page);
});

test("редактор урока называет упражнение с ошибкой", async ({ page }) => {
  await signUpAdmin(page);
  await page.goto("/admin/dersler/sure-112");
  await expect(page.getByLabel("Dərsin adı")).toHaveValue(/112/);
  const second = page.getByRole("group", { name: "Tapşırıq 2" });
  const answer = second.getByLabel("Düzgün variantın nömrəsi");
  await answer.fill((await answer.inputValue()) === "1" ? "2" : "1");
  await page.getByRole("button", { name: "Yadda saxla" }).click();
  await expect(page.getByText("Tapşırıq 2: göstərilən cavab düzgün deyil")).toBeVisible();
  await deleteAccount(page);
});

test("ученику и гостю админка закрыта, сброс кеша без секрета тоже", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/giris\?next=%2Fadmin/);
  await page.goto("/qeydiyyat");
  await signUp(page);
  for (const path of ["/admin", "/admin/ses", "/admin/transkripsiya", "/admin/dersler/sure-1"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(/İdarəetmə|audio|Dərsin/);
    await expect(page.getByRole("button", { name: "Yadda saxla" })).toHaveCount(0);
  }
  await page.goto("/parametrler");
  await expect(page.getByRole("button", { name: "Çıxış" })).toBeVisible();
  await expect(page.getByRole("link", { name: "İdarəetmə" })).toHaveCount(0);
  const res = await page.request.post("/internal/revalidate", { data: { tag: "surah-1" } });
  expect(res.status()).toBe(401);
  await deleteAccount(page);
});
