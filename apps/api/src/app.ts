import express, { type Express } from "express";
import helmet from "helmet";
import type { Db } from "./db/client";
import { errorHandler, notFound } from "./middleware/error";
import { requestLog } from "./middleware/request-log";
import { healthRoutes } from "./modules/health/routes";
import { letterRoutes } from "./modules/letters/routes";
import { quranRoutes } from "./modules/quran/routes";

type AppOptions = {
  db: Db;
  /** Без него аудио аятов не отдаётся, и плеер скрыт. */
  audioBaseUrl?: string | undefined;
};

/** Собирает приложение без listen, чтобы тесты могли поднять его сами. */
export function createApp({ db, audioBaseUrl }: AppOptions): Express {
  const app = express();
  app.use(helmet());
  app.use(requestLog);
  // Этап 5: обработчик Better Auth должен стоять здесь, до express.json().
  app.use(express.json({ limit: "100kb" }));
  app.use("/api/v1", healthRoutes(db), quranRoutes(db, audioBaseUrl), letterRoutes(db));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
