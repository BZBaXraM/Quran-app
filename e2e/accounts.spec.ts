import { expect, type Page, test } from "@playwright/test";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "../packages/shared/src/auth";
import { confirmLink, deleteAccount, PASSWORD, signUp, useOwnIp } from "./account";

const LIMITED = "Həddindən çox cəhd";

test.beforeEach(({ context }) => useOwnIp(context));

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Şifrə").fill(password);
  await page.getByRole("button", { name: "Daxil ol" }).click();
}

const saved = (page: Page, method: string, path: string) =>
  page.waitForResponse((res) => res.request().method() === method && res.url().includes(path));
/** Пока страница догружается, аяты лежат в скрытом блоке, и прокрутка к ним ничего не делает. */
async function scrollToAyah(page: Page, number: number) {
  const ayah = page.locator(`#ayah-${number}`);
  await expect(ayah).toBeVisible();
  await ayah.evaluate((el) => el.scrollIntoView());
  await expect(ayah).toBeInViewport();
}
const bookmark = (page: Page, number: number) => page.locator(`#ayah-${number} [data-bookmark]`); // поиск по роли среди 6000 слов занимает секунды

test("гость ставит закладку: вход, возврат к аяту, закладка, удаление аккаунта", async ({
  page,
}) => {
  await page.goto("/quran/2");
  await page.locator("#ayah-3").scrollIntoViewIfNeeded();
  await expect(bookmark(page, 3)).toHaveAccessibleName("3. ayəyə əlfəcin");
  // Нажатие до загрузки скрипта ничего не делает, поэтому повторяем.
  await expect(async () => {
    if (await bookmark(page, 3).isVisible()) await bookmark(page, 3).click({ timeout: 1000 });
    await expect(page).toHaveURL(/\/giris\?next=/, { timeout: 2000 });
  }).toPass();
  await page.getByRole("link", { name: "Qeydiyyatdan keç" }).click();
  const email = await signUp(page);
  await expect(page).toHaveURL("/quran/2#ayah-3");

  const put = saved(page, "PUT", "/bookmarks/");
  await bookmark(page, 3).click();
  await put;
  await expect(bookmark(page, 3)).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(bookmark(page, 3)).toHaveAttribute("aria-pressed", "true");
  await expect(bookmark(page, 4)).toHaveAttribute("aria-pressed", "false");

  await page.goto("/quran");
  await page.getByRole("link", { name: "əl-Bəqərə, 3. ayə" }).last().click();
  await expect(page.locator("#ayah-3")).toBeInViewport();
  const remove = saved(page, "DELETE", "/bookmarks/");
  await bookmark(page, 3).click();
  await remove;
  await page.goto("/quran");
  await expect(page.getByText("Hələ əlfəcin yoxdur")).toBeVisible();

  await deleteAccount(page);
  await page.goto("/giris");
  await signIn(page, email);
  await expect(page.getByText("Email və ya şifrə yanlışdır")).toBeVisible();
});

test("место чтения сохраняется при прокрутке, но не при простом открытии", async ({ page }) => {
  await page.goto("/qeydiyyat");
  await signUp(page);
  await page.goto("/quran/2");
  const put = saved(page, "PUT", "/reading-position");
  await scrollToAyah(page, 40);
  const { ayahId } = (await put).request().postDataJSON();
  expect(Math.abs(ayahId - 7 - 40)).toBeLessThanOrEqual(1);

  await page.goto("/quran/114");
  await expect(page.locator(".ayah")).toHaveCount(6);
  await page.goto("/quran");
  const link = page.getByRole("link", { name: "Oxumağa davam et" });
  await expect(link).toContainText("əl-Bəqərə");

  // Уход по ссылке внутри приложения сохраняет место, не дожидаясь пяти секунд.
  await link.click();
  await expect(page.locator("#ayah-40")).toBeInViewport();
  await scrollToAyah(page, 80);
  const onLeave = saved(page, "PUT", "/reading-position");
  await page.getByRole("link", { name: "Quran", exact: true }).click();
  expect(Math.abs((await onLeave).request().postDataJSON().ayahId - 7 - 80)).toBeLessThanOrEqual(1);
  await deleteAccount(page);
});

test("настройки едут за учеником и не остаются на чужом устройстве", async ({ page, browser }) => {
  await page.goto("/parametrler");
  await page.getByText("Sadə", { exact: true }).click(); // выбор гостя перейдёт в аккаунт
  await page.goto("/qeydiyyat?next=/parametrler");
  const email = await signUp(page);
  await expect(page.getByText(email)).toBeVisible();
  const patch = saved(page, "PATCH", "/settings");
  await page.getByText("Tünd", { exact: true }).click();
  await page.getByLabel("Saat qurşağı").selectOption("America/New_York");
  await patch;
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");

  const other = await browser.newContext();
  await useOwnIp(other);
  const second = await other.newPage();
  await second.goto("/giris?next=/parametrler");
  await signIn(second, email);
  await expect(second.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(second.getByLabel("Sadə", { exact: true })).toBeChecked();
  await expect(second.getByLabel("Saat qurşağı")).toHaveValue("America/New_York");
  await second.reload();
  await expect(second.locator("html")).toHaveAttribute("data-theme", "dark");

  await second.getByRole("button", { name: "Çıxış" }).click();
  await expect(second.getByText("saxlamaq üçün daxil olun")).toBeVisible();
  await expect(second.locator("html")).toHaveAttribute("data-theme", "system");
  await expect(second.getByLabel("Dəqiq", { exact: true })).toBeChecked();
  await other.close();
  await deleteAccount(page);
});

test("формы: ошибки, сброс пароля, чужой адрес возврата, лимит попыток", async ({ page }) => {
  await page.goto("/qeydiyyat");
  await page.getByLabel("Ad", { exact: true }).fill("Test");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("button", { name: "Qeydiyyatdan keç" }).click();
  await expect(page.getByText("Email düzgün yazılmayıb")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeFocused();

  await page.goto("/sifre-berpa");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByRole("button", { name: "Keçid göndər" }).click();
  await expect(page.getByText("məktub göndərildi")).toBeVisible();

  await page.goto("/sifre-berpa?token=wrong");
  await page.getByLabel("Yeni şifrə").fill(PASSWORD);
  await page.getByRole("button", { name: "Şifrəni saxla" }).click();
  await expect(page.getByText("Keçid köhnəlib")).toBeVisible();

  await page.goto("/giris?next=//evil.example");
  await expect(page.getByRole("link", { name: "Qeydiyyatdan keç" })).toHaveAttribute(
    "href",
    "/qeydiyyat?next=%2Fpanel",
  );
  for (let i = 0; i < 12; i++) {
    await signIn(page, "nobody@example.com", "wrong-password");
    await expect(page.getByText(/yanlışdır|Həddindən/)).toBeVisible();
    if (await page.getByText(LIMITED).isVisible()) break;
  }
  await expect(page.getByText(LIMITED)).toBeVisible();
});

test("access-токен истёк: сервер и браузер обновляют его сами, без нового входа", async ({
  page,
  context,
}) => {
  await page.goto("/qeydiyyat?next=/panel");
  await signUp(page);
  const cookies = async () =>
    Object.fromEntries((await context.cookies()).map(({ name, value }) => [name, value]));
  const heading = page.getByRole("heading", { level: 1 });
  await expect(page).toHaveURL("/panel");
  const title = await heading.innerText();

  // Страница, собранная на сервере: токены меняет proxy.ts.
  const first = await cookies();
  await context.clearCookies({ name: ACCESS_COOKIE });
  await page.reload();
  await expect(heading).toHaveText(title);
  const second = await cookies();
  expect(second[ACCESS_COOKIE]).toBeTruthy();
  expect(second[REFRESH_COOKIE]).not.toBe(first[REFRESH_COOKIE]);

  // Статическая страница: токены меняет браузер, один раз на все запросы.
  // Фоновая подгрузка ссылок идёт через proxy.ts и могла бы обновить их раньше.
  await page.route(/[?&]_rsc=/, (route) => route.abort());
  await context.clearCookies({ name: ACCESS_COOKIE });
  let refreshes = 0;
  page.on("request", (req) => {
    if (req.url().endsWith("/api/auth/refresh")) refreshes++;
  });
  await page.goto("/quran/1");
  const put = saved(page, "PUT", "/bookmarks/");
  await expect(async () => {
    await bookmark(page, 3).click({ timeout: 1000 });
    await expect(bookmark(page, 3)).toHaveAttribute("aria-pressed", "true", { timeout: 2000 });
  }).toPass();
  expect((await put).status()).toBe(204);
  expect(refreshes).toBe(1);
  await page.unroute(/[?&]_rsc=/);

  await deleteAccount(page);
  expect(await cookies()).not.toHaveProperty([REFRESH_COOKIE]);
});

test("email не подтверждён: вход закрыт, письмо можно запросить снова; пароль можно показать", async ({
  page,
}) => {
  await page.goto("/qeydiyyat");
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.getByLabel("Ad", { exact: true }).fill("Test");
  await page.getByLabel("Email").fill(email);
  const password = page.getByLabel("Yeni şifrə");
  await password.fill(PASSWORD);
  await expect(password).toHaveAttribute("type", "password");
  const toggle = page.getByRole("button", { name: "Simvolları göstər" });
  await toggle.click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue(PASSWORD);
  await toggle.click();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Qeydiyyatdan keç" }).click();
  await expect(page.getByText("məktub göndərdik")).toBeVisible();

  await page.goto("/giris");
  await signIn(page, email);
  await expect(page.getByText("məktub göndərdik")).toBeVisible();
  await page.getByRole("button", { name: "Yenidən göndər" }).click();
  await expect(page.getByText("Məktub yenidən göndərildi")).toBeVisible();

  const confirm = page.getByRole("button", { name: "Emaili təsdiqlə" });
  await page.goto(confirmLink(email, "/panel", -10));
  await confirm.click();
  await expect(page.getByText("Keçid köhnəlib və ya")).toBeVisible();
  await page.goto(confirmLink(email, "/kurs"));
  await confirm.click();
  await expect(page).toHaveURL("/kurs");
  await deleteAccount(page);
});
