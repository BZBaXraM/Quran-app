import type { Request, RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { ApiError } from "./error";

/**
 * Серверные компоненты Next.js ходят в API напрямую, с адреса самого Next.js и без X-Forwarded-For.
 * Считать их одним посетителем нельзя.
 */
function isInternal(req: Request): boolean {
  const isTrusted: (address: string, hop: number) => boolean = req.app.get("trust proxy fn");
  return !req.headers["x-forwarded-for"] && isTrusted(req.socket.remoteAddress ?? "", 0);
}

export function limitByIp(limit: number, windowMs: number): RequestHandler {
  return rateLimit({
    limit,
    windowMs,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: isInternal,
    handler: () => {
      throw new ApiError(429, "RATE_LIMITED", "Too many requests");
    },
  });
}
