import pino from "pino";

export const logger = pino({
  level: process.env.NODE_ENV === "test" ? "silent" : "info",
});

/**
 * Безопасное описание ошибки для лога. Drizzle кладёт в message параметры запроса, PostgreSQL пишет
 * значения в detail: там бывают email и хеш пароля, поэтому берём только текст SQL и код.
 */
export function describeError(err: unknown): Record<string, unknown> {
  if (!(err instanceof Error)) return { type: typeof err };
  const code = "code" in err ? err.code : undefined;
  if ("query" in err && "params" in err) {
    return { type: err.name, query: err.query, cause: describeError(err.cause) };
  }
  return { type: err.name, code, message: err.message, stack: err.stack };
}
