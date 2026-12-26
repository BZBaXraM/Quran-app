import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { isAPIError } from "better-auth/api";
import * as authSchema from "./db/auth-schema";
import type { Db } from "./db/client";
import type { SendEmail } from "./email";
import { describeError, logger } from "./logger";
import { deleteVerifications } from "./modules/account/repo";

type AuthOptions = { db: Db; secret: string; baseUrl: string; sendEmail: SendEmail };

export function createAuth({ db, secret, baseUrl, sendEmail }: AuthOptions) {
  return betterAuth({
    appName: "Oxu",
    baseURL: baseUrl,
    secret,
    database: drizzleAdapter(db, { provider: "pg", schema: authSchema, transaction: true }),
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      // Без await: иначе по времени ответа видно, есть ли такой email.
      sendResetPassword: async ({ user, token }) => {
        void sendEmail({
          to: user.email,
          subject: "Oxu: şifrənin bərpası",
          text: `Yeni şifrə təyin etmək üçün keçidi açın:\n${baseUrl}/sifre-berpa?token=${token}\n\nKeçid 1 saat etibarlıdır. Bunu siz istəməmisinizsə, məktuba fikir verməyin.`,
        });
      },
    },
    user: {
      additionalFields: {
        // input: false закрывает поле при регистрации. Роль выдаёт только bun run admin:grant.
        role: { type: ["user", "admin"], required: true, defaultValue: "user", input: false },
      },
      deleteUser: {
        enabled: true,
        // Ссылки на сброс пароля не связаны с user внешним ключом, каскад их не удалит.
        afterDelete: ({ id }) => deleteVerifications(db, id),
      },
    },
    // Собираем только email, имя и прогресс: IP и браузер в сессию не пишем.
    databaseHooks: {
      session: {
        create: {
          before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },
    // Удаление идёт через DELETE /api/v1/account, который всегда требует пароль.
    disabledPaths: ["/delete-user", "/delete-user/callback"],
    // Лимиты общие для всего API, см. middleware/rate-limit.ts.
    rateLimit: { enabled: false },
    advanced: {
      // Явно, потому что при NODE_ENV=test библиотека эти проверки выключает.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      useSecureCookies: baseUrl.startsWith("https://"),
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    },
    // Подробности библиотеки не пишем: в них бывают email и параметры запросов.
    logger: { log: (level, message) => logger[level]({ module: "auth" }, message) },
    onAPIError: {
      onError: (err) => {
        if (!isAPIError(err)) logger.error({ err: describeError(err) }, "auth error");
      },
    },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;
