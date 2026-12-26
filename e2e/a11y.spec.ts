import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { deleteAccount, signUp, useOwnIp } from "./account";

test.beforeEach(({ context }) => useOwnIp(context));

/** Серьёзные нарушения WCAG 2.2 AA на открытой странице. */
async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = violations
    .filter(({ impact }) => impact === "serious" || impact === "critical")
    .map(({ id, nodes }) => ({
      id,
      nodes: nodes
        .slice(0, 3)
        .map(({ html, failureSummary }) => ({ html: html.slice(0, 160), failureSummary })),
    }));
  expect(serious, page.url()).toEqual([]);
}

async function visit(page: Page, paths: string[]) {
  for (const path of paths) {
    await page.goto(path);
    // Пока страница догружается, в документе две копии <main>, одна скрыта.
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator(".skeleton")).toHaveCount(0);
    await expectAccessible(page);
  }
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test("экраны гостя", async ({ page }) => {
      await visit(page, [
        "/",
        "/quran",
        "/quran/1",
        "/elifba",
        "/kurs",
        "/kurs/herfler-1",
        "/giris",
        "/qeydiyyat",
        "/sifre-berpa",
        "/email-tesdiq?token=x",
        "/parametrler",
        "/haqqinda",
      ]);
    });

    test("экраны ученика и упражнение с ответом", async ({ page }) => {
      await page.goto("/qeydiyyat");
      await signUp(page);
      await visit(page, ["/panel", "/tekrar", "/parametrler", "/kurs/herfler-1"]);
      const start = page.getByRole("button", { name: "Tapşırıqlara keç" });
      const next = page.getByRole("button", { name: "Davam et" });
      while (await next.isVisible()) await next.click();
      await start.click();
      await expect(start).toHaveCount(0);
      await expectAccessible(page);
      await page.locator("[data-option='0']").first().click();
      await expect(page.getByRole("button", { name: "Davam et" })).toBeVisible();
      await expectAccessible(page);
      await deleteAccount(page);
    });
  });
}
