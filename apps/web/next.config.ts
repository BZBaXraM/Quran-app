import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Next.js читает .env только из своей папки, а у проекта он один, в корне.
// Уже заданные переменные окружения loadEnvFile не перезаписывает.
const rootEnv = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// next build записывает адрес в манифест, поэтому переменная нужна уже при сборке.
const apiUrl = process.env.API_INTERNAL_URL || "http://localhost:4000";

const nextConfig: NextConfig = {
  // Правила для агентов лежат в корневом CLAUDE.md, версии закреплены в ТЗ.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Только для Docker: next start с такой сборкой не работает.
  ...(process.env.NEXT_OUTPUT === "standalone" && {
    output: "standalone" as const,
    outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  }),
  transpilePackages: ["@oxu/shared"],
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
