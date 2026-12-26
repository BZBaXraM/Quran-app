import type { RequestHandler } from "express";
import { ApiError } from "./error";

const MAX_BYTES = 100 * 1024;

/** Для /api/auth: Better Auth читает тело сам, и лимит express.json() на него не действует. */
export const limitBody: RequestHandler = (req, _res, next) => {
  const isUnsized = req.headers["transfer-encoding"] !== undefined;
  if (isUnsized || Number(req.headers["content-length"] ?? 0) > MAX_BYTES) {
    throw new ApiError(400, "VALIDATION", "Request body is too large or has no length");
  }
  next();
};
