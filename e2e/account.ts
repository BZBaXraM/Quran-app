import { createHmac } from "node:crypto";
import { type BrowserContext, expect, type Page } from "@playwright/test";
import { AUTH_SECRET } from "../playwright.config";

export const PASSWORD = "correct-password";

/** У каждого теста свой IP, иначе они вместе упрутся в лимит входа. */
export async function useOwnIp(context: BrowserContext) {
  const part = () => Math.floor(Math.random() * 65_536).toString(16);
  await context.setExtraHTTPHeaders({ "X-Forwarded-For": `2001:db8:${part()}:${part()}::1` });
}

/** Ссылка, какую API отправляет письмом: JWT с адресом, подписанный секретом API. */
export function confirmLink(email: string, next: string, seconds = 3600) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const data = `${part({ alg: "HS256" })}.${part({ email, iat: now, exp: now + seconds })}`;
  const token = `${data}.${createHmac("sha256", AUTH_SECRET).update(data).digest("base64url")}`;
  return `/email-tesdiq?${new URLSearchParams({ token, next })}`;
}

/** Регистрация вместе с подтверждением email. */
export async function signUp(page: Page) {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.getByLabel("Ad", { exact: true }).fill("Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Yeni şifrə").fill(PASSWORD);
  await page.getByRole("button", { name: "Qeydiyyatdan keç" }).click();
  await expect(page.getByText(`${email} ünvanına məktub göndərdik`)).toBeVisible();
  const next = new URL(page.url()).searchParams.get("next") ?? "/panel";
  await page.goto(confirmLink(email, next));
  await page.getByRole("button", { name: "Emaili təsdiqlə" }).click();
  await expect(page).not.toHaveURL(/email-tesdiq/);
  return email;
}

export async function deleteAccount(page: Page) {
  await page.goto("/parametrler");
  await page.getByText("Hesabı sil").click();
  await page.getByLabel("Şifrə").fill(PASSWORD);
  await page.getByRole("button", { name: "Həmişəlik sil" }).click();
  await expect(page).toHaveURL("/");
}
