import express, { type Express } from "express";
import helmet from "helmet";
import type { Db } from "./db/client";
import { errorHandler, notFound } from "./middleware/error";
import { requestLog } from "./middleware/request-log";
import { healthRoutes } from "./modules/health/routes";

/** Собирает приложение без listen, чтобы тесты могли поднять его сами. */
export function createApp({ db }: { db: Db }): Express {
  const app = express();
  app.use(helmet());
  app.use(requestLog);
  // Этап 5: обработчик Better Auth должен стоять здесь, до express.json().
  app.use(express.json({ limit: "100kb" }));
  app.use("/api/v1", healthRoutes(db));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
