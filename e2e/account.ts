import { type BrowserContext, expect, type Page } from "@playwright/test";

export const PASSWORD = "correct-password";

/** У каждого теста свой IP, иначе они вместе упрутся в лимит входа. */
export async function useOwnIp(context: BrowserContext) {
  const part = () => Math.floor(Math.random() * 65_536).toString(16);
  await context.setExtraHTTPHeaders({ "X-Forwarded-For": `2001:db8:${part()}:${part()}::1` });
}

export async function signUp(page: Page) {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.getByLabel("Ad", { exact: true }).fill("Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Yeni şifrə").fill(PASSWORD);
  await page.getByRole("button", { name: "Qeydiyyatdan keç" }).click();
  await expect(page).not.toHaveURL(/qeydiyyat/);
  return email;
}

export async function deleteAccount(page: Page) {
  await page.goto("/parametrler");
  await page.getByText("Hesabı sil").click();
  await page.getByLabel("Şifrə").fill(PASSWORD);
  await page.getByRole("button", { name: "Həmişəlik sil" }).click();
  await expect(page).toHaveURL("/");
}
