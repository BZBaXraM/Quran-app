import { defineConfig, devices } from "@playwright/test";

// Свои порты: E2E не мешают запущенному bun run dev.
const API_URL = "http://localhost:4010";
const WEB_URL = "http://localhost:3010";
/** Им же e2e/account.ts подписывает ссылку подтверждения: писем в тестах нет. */
export const AUTH_SECRET = "e2e-auth-secret-e2e-auth-secret-e2e";
const REVALIDATE_SECRET = "e2e-revalidate-secret";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // github: имя упавшего теста видно в сводке CI без чтения логов.
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  timeout: process.env.CI ? 60_000 : 30_000,
  use: { baseURL: WEB_URL, locale: "az", trace: "retain-on-failure" },
  projects: [
    {
      name: "360",
      use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } },
    },
    { name: "1280", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      command: "bun src/index.ts",
      cwd: "apps/api",
      url: `${API_URL}/api/v1/health`,
      // Тесты перехватывают этот адрес и отдают тишину: сеть и чужие записи им не нужны.
      env: {
        API_PORT: "4010",
        BETTER_AUTH_URL: WEB_URL,
        BETTER_AUTH_SECRET: AUTH_SECRET,
        REVALIDATE_SECRET,
        // Письма тестов никуда не уходят, даже если ключ задан в окружении.
        RESEND_API_KEY: "",
        AUDIO_BASE_URL: `${WEB_URL}/e2e-audio`,
      },
    },
    {
      // Кеш ответов API переживает сборку, а в нём могут быть данные другого запуска.
      command: "rm -rf .next/cache/fetch-cache && bunx next build && bunx next start --port 3010",
      cwd: "apps/web",
      url: WEB_URL,
      timeout: 120_000,
      env: { API_INTERNAL_URL: API_URL, BETTER_AUTH_URL: WEB_URL, REVALIDATE_SECRET },
    },
  ],
});
