import type { RequestHandler } from "express";
import { logger } from "../logger";

/** Пишет только метод, путь, статус и время: без cookie, тела и строки запроса. */
export const requestLog: RequestHandler = (req, res, next) => {
  const startedAt = performance.now();
  const { method, path } = req;
  res.on("finish", () => {
    const ms = Math.round(performance.now() - startedAt);
    logger.info({ method, path, status: res.statusCode, ms }, "request");
  });
  next();
};
