import { REFRESH_COOKIE } from "@oxu/shared";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { isAPIError } from "better-auth/api";
import type { AccessTokens } from "./access-token";
import * as authSchema from "./db/auth-schema";
import type { Db } from "./db/client";
import type { SendEmail } from "./email";
import { describeError, logger } from "./logger";
import { deleteExpiredSessions, deleteVerifications } from "./modules/account/repo";
import { firstToken, refreshTokens } from "./refresh-token";

/** Столько можно не заходить и остаться в аккаунте: каждое обновление токена продлевает срок. */
const REFRESH_SECONDS = 30 * 24 * 60 * 60;

type AuthOptions = {
  db: Db;
  secret: string;
  baseUrl: string;
  access: AccessTokens;
  sendEmail: SendEmail;
};

export function createAuth({ db, secret, baseUrl, access, sendEmail }: AuthOptions) {
  return betterAuth({
    appName: "Oxu",
    baseURL: baseUrl,
    secret,
    database: drizzleAdapter(db, { provider: "pg", schema: authSchema, transaction: true }),
    session: { expiresIn: REFRESH_SECONDS },
    plugins: [refreshTokens(db, access)],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      // В ответе занятый адрес не виден, о нём узнаёт только владелец. Ссылку подтверждения здесь
      // слать нельзя: аккаунт с его адресом мог создать чужой, со своим паролем.
      onExistingUserSignUp: async ({ user }) => {
        void sendEmail({
          to: user.email,
          subject: "Oxu: hesabınız artıq var",
          text: `Bu email ilə hesab artıq var. Daxil olun:\n${baseUrl}/giris\n\nŞifrəni unutmusunuzsa:\n${baseUrl}/sifre-berpa\n\nQeydiyyatdan siz keçməmisinizsə, məktuba fikir verməyin.`,
        });
      },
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
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60,
      // Без await, как и сброс пароля.
      sendVerificationEmail: async ({ user, url, token }) => {
        // Из адреса возврата берём только next: страница подтверждения всегда наша.
        const callback = new URL(new URL(url).searchParams.get("callbackURL") ?? "/", baseUrl);
        const link = new URL("/email-tesdiq", baseUrl);
        link.searchParams.set("token", token);
        const next = callback.searchParams.get("next");
        if (next) link.searchParams.set("next", next);
        void sendEmail({
          to: user.email,
          subject: "Oxu: emaili təsdiqləyin",
          text: `Hesabı açmaq üçün keçidi açın və emaili təsdiqləyin:\n${link}\n\nKeçid 1 saat etibarlıdır. Qeydiyyatdan siz keçməmisinizsə, məktuba fikir verməyin.`,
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
          before: async (session) => {
            await deleteExpiredSessions(db, session.userId);
            const token = firstToken();
            return { data: { ...session, token, ipAddress: null, userAgent: null } };
          },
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
      cookiePrefix: "oxu",
      cookies: { session_token: { name: REFRESH_COOKIE } },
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
