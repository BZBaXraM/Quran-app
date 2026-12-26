import { toNodeHandler } from "better-auth/node";
import express, { type Express } from "express";
import helmet from "helmet";
import type { AccessTokens } from "./access-token";
import type { Auth } from "./auth";
import type { Db } from "./db/client";
import { limitBody } from "./middleware/body-limit";
import { errorHandler, notFound } from "./middleware/error";
import { limitByIp } from "./middleware/rate-limit";
import { requestLog } from "./middleware/request-log";
import { optionalUser, requireAdmin, requireUser } from "./middleware/session";
import { accountRoutes } from "./modules/account/routes";
import { adminRoutes } from "./modules/admin/routes";
import { bookmarkRoutes } from "./modules/bookmarks/routes";
import { dashboardRoutes } from "./modules/dashboard/routes";
import { healthRoutes } from "./modules/health/routes";
import { lessonRoutes } from "./modules/lessons/routes";
import { letterRoutes } from "./modules/letters/routes";
import { quranRoutes } from "./modules/quran/routes";
import { readingRoutes } from "./modules/reading/routes";
import { reviewRoutes } from "./modules/reviews/routes";
import { settingsRoutes } from "./modules/settings/routes";
import type { Revalidate } from "./revalidate";

const MINUTE = 60_000;

/** Адреса, где можно подбирать пароль или засыпать письмами. */
const SENSITIVE = [
  "/api/auth/sign-up/email",
  "/api/auth/send-verification-email",
  "/api/auth/sign-in/email",
  "/api/auth/request-password-reset",
  "/api/auth/reset-password",
  "/api/v1/account",
];

/** Остальные адреса Better Auth закрыты: они принимают refresh-токен вместо access-токена. */
const AUTH_PATHS = [
  "/api/auth/send-verification-email",
  "/api/auth/sign-up/email",
  "/api/auth/sign-in/email",
  "/api/auth/sign-out",
  "/api/auth/refresh",
  "/api/auth/request-password-reset",
  "/api/auth/reset-password",
];

type AppOptions = {
  db: Db;
  auth: Auth;
  access: AccessTokens;
  /** Без него аудио аятов не отдаётся, и плеер скрыт. */
  audioBaseUrl?: string | undefined;
  trustProxy?: string;
  /** Папка с загруженным аудио букв. */
  uploadDir: string;
  /** Сброс кеша суры в Next.js после правки в админке. */
  revalidate: Revalidate;
  /** Часы: тесты переводят их на другой день. */
  now?: () => Date;
};

/** Собирает приложение без listen, чтобы тесты могли поднять его сами. */
export function createApp(options: AppOptions): Express {
  const { db, auth, access, audioBaseUrl, trustProxy, uploadDir, revalidate } = options;
  const { now = () => new Date() } = options;
  const app = express();
  app.set("trust proxy", trustProxy ?? "loopback");
  app.use(helmet());
  app.use(requestLog);
  app.use(SENSITIVE, limitByIp(10, 15 * MINUTE));
  app.use("/api", limitByIp(300, MINUTE));
  // Обязательно до express.json(): Better Auth читает тело запроса сам.
  app.post(AUTH_PATHS, limitBody, toNodeHandler(auth));
  app.get("/api/auth/verify-email", toNodeHandler(auth));
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/v1/audio", express.static(uploadDir, { index: false, maxAge: "1h" }));

  const onlyUser = requireUser(access);
  const anyone = optionalUser(access);
  app.use(
    "/api/v1",
    healthRoutes(db),
    quranRoutes(db, audioBaseUrl),
    letterRoutes(db),
    settingsRoutes(db, onlyUser),
    bookmarkRoutes(db, onlyUser),
    readingRoutes(db, onlyUser),
    accountRoutes(db, auth, { requireUser: onlyUser, optionalUser: anyone }),
    lessonRoutes(db, {
      requireUser: onlyUser,
      optionalUser: anyone,
      audioBaseUrl,
      now,
    }),
    reviewRoutes(db, { requireUser: onlyUser, audioBaseUrl, now }),
    dashboardRoutes(db, onlyUser, now),
    adminRoutes(db, { requireAdmin: requireAdmin(access, db), uploadDir, revalidate, now }),
  );
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
