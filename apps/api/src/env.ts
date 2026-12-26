import { DEV_REVALIDATE_SECRET } from "@oxu/shared";
import { z } from "zod";

const DEV_DATABASE_URL = "postgres://oxu:oxu@localhost:5432/oxu";

// Разрешения чтеца на публичный запуск пока нет (ТЗ, раздел 15): без настройки аудио есть только
// в разработке. Адрес everyayah.com без www не отвечает.
const DEV_AUDIO_BASE_URL = "https://www.everyayah.com/data";

const DEV_AUTH_SECRET = "oxu-development-only-secret-do-not-deploy";

// С этого адреса Resend пишет без своего домена, но только на почту владельца ключа.
const DEV_EMAIL_FROM = "Oxu <onboarding@resend.dev>";

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: postgresUrl.optional(),
    BETTER_AUTH_SECRET: z.string().min(32).optional(),
    BETTER_AUTH_URL: z.url().default("http://localhost:3000"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    AUDIO_BASE_URL: z.url().optional(),
    REVALIDATE_SECRET: z.string().min(16).optional(),
    /** Адрес Next.js внутри сети. По умолчанию публичный. */
    WEB_INTERNAL_URL: z.url().optional(),
    UPLOAD_DIR: z.string().default("./uploads"),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
    /** Адреса прокси перед API: по ним Express находит настоящий IP посетителя. */
    TRUST_PROXY: z.string().default("loopback"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    for (const key of [
      "DATABASE_URL",
      "BETTER_AUTH_SECRET",
      "REVALIDATE_SECRET",
      "RESEND_API_KEY",
      "EMAIL_FROM",
    ] as const) {
      if (!env[key]) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: "обязательна в продакшене",
        });
      }
    }
  })
  .transform((env) => ({
    ...env,
    DATABASE_URL: env.DATABASE_URL ?? DEV_DATABASE_URL,
    BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET ?? DEV_AUTH_SECRET,
    REVALIDATE_SECRET: env.REVALIDATE_SECRET ?? DEV_REVALIDATE_SECRET,
    WEB_INTERNAL_URL: env.WEB_INTERNAL_URL ?? env.BETTER_AUTH_URL,
    EMAIL_FROM: env.EMAIL_FROM ?? DEV_EMAIL_FROM,
    AUDIO_BASE_URL:
      env.AUDIO_BASE_URL ?? (env.NODE_ENV === "development" ? DEV_AUDIO_BASE_URL : undefined),
  }));

export type Env = z.output<typeof envSchema>;

/** Пустая строка в .env означает «не задано». Значения переменных в текст ошибки не попадают. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const filled = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const result = envSchema.safeParse(filled);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Неверные переменные окружения:\n${lines.join("\n")}`);
  }
  return result.data;
}
