import { type BrowserContext, expect, type Page, test } from "@playwright/test";

const PASSWORD = "correct-password";
const LIMITED = "Həddindən çox cəhd";

/** У каждого теста свой IP, иначе они вместе упрутся в лимит входа. */
async function useOwnIp(context: BrowserContext) {
  const part = () => Math.floor(Math.random() * 65_536).toString(16);
  await context.setExtraHTTPHeaders({ "X-Forwarded-For": `2001:db8:${part()}:${part()}::1` });
}
test.beforeEach(({ context }) => useOwnIp(context));

async function signUp(page: Page) {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.getByLabel("Ad", { exact: true }).fill("Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Yeni şifrə").fill(PASSWORD);
  await page.getByRole("button", { name: "Qeydiyyatdan keç" }).click();
  await expect(page).not.toHaveURL(/qeydiyyat/);
  return email;
}

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Şifrə").fill(password);
  await page.getByRole("button", { name: "Daxil ol" }).click();
}

async function deleteAccount(page: Page) {
  await page.goto("/parametrler");
  await page.getByText("Hesabı sil").click();
  await page.getByLabel("Şifrə").fill(PASSWORD);
  await page.getByRole("button", { name: "Həmişəlik sil" }).click();
  await expect(page).toHaveURL("/");
}

const saved = (page: Page, method: string, path: string) =>
  page.waitForResponse((res) => res.request().method() === method && res.url().includes(path));
const bookmark = (page: Page, number: number) =>
  page.getByRole("button", { name: `${number}. ayəyə əlfəcin`, exact: true });

test("гость ставит закладку: вход, возврат к аяту, закладка, удаление аккаунта", async ({
  page,
}) => {
  await page.goto("/quran/2");
  await page.locator("#ayah-3").scrollIntoViewIfNeeded();
  await bookmark(page, 3).click();
  await expect(page).toHaveURL(/\/giris\?next=/);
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
  await page.locator("#ayah-40").evaluate((el) => el.scrollIntoView());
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
  await page.locator("#ayah-80").evaluate((el) => el.scrollIntoView());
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
    "/qeydiyyat?next=%2Fquran",
  );
  for (let i = 0; i < 12; i++) {
    await signIn(page, "nobody@example.com", "wrong-password");
    await expect(page.getByText(/yanlışdır|Həddindən/)).toBeVisible();
    if (await page.getByText(LIMITED).isVisible()) break;
  }
  await expect(page.getByText(LIMITED)).toBeVisible();
});
