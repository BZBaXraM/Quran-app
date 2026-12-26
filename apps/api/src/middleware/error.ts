import type { ErrorCode, ErrorResponse } from "@oxu/shared";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { describeError, logger } from "../logger";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = () => {
  throw new ApiError(404, "NOT_FOUND", "Route not found");
};

/** Ошибки разбора тела (битый JSON, превышен лимит) приходят от Express со статусом 4xx. */
function isClientError(err: unknown): boolean {
  if (!(err instanceof Error) || !("status" in err)) return false;
  return typeof err.status === "number" && err.status >= 400 && err.status < 500;
}

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (isClientError(err)) return new ApiError(400, "VALIDATION", "Malformed request");
  return new ApiError(500, "INTERNAL", "Internal server error");
}

// Express узнаёт обработчик ошибок по четырём параметрам.
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const apiError = toApiError(err);
  if (apiError.status >= 500) logger.error({ err: describeError(err) }, "unhandled error");
  const body: ErrorResponse = {
    error: {
      code: apiError.code,
      message: apiError.message,
      details: apiError.details,
    },
  };
  res.status(apiError.status).json(body);
};
