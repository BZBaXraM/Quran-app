/** Запросы из браузера. Код ошибки переводится в текст по messages/az.json, раздел errors. */
export class ClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details: unknown = {},
  ) {
    super(code);
  }
}

/** Express отвечает { error: { code } }, Better Auth отвечает { code }. */
function errorCode(body: unknown): string {
  const { error, code } = (body ?? {}) as { error?: { code?: string }; code?: string };
  return error?.code ?? code ?? "INTERNAL";
}

const errorDetails = (body: unknown) =>
  (body as { error?: { details?: unknown } } | null)?.error?.details ?? {};

type Options = { body?: unknown; keepalive?: boolean };

async function send(path: string, init: RequestInit) {
  const res = await fetch(`/api${path}`, init).catch(() => {
    throw new ClientError(0, "NETWORK");
  });
  const data: unknown = res.status === 204 ? undefined : await res.json().catch(() => null);
  return { res, data };
}

let refreshing: Promise<unknown> | undefined;

/**
 * Обновляет токены один раз на все запросы, которые ждут. Неудача не ошибка: сервер сотрёт cookie,
 * и повторный запрос ответит уже как гостю.
 */
function refreshTokens() {
  refreshing ??= send("/auth/refresh", { method: "POST" })
    .catch(() => undefined)
    .finally(() => {
      refreshing = undefined;
    });
  return refreshing;
}

export async function request<T = void>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  { body, keepalive = false }: Options = {},
): Promise<T> {
  const init: RequestInit = { method, keepalive };
  if (body instanceof FormData) init.body = body;
  else if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers = { "Content-Type": "application/json" };
  }
  let { res, data } = await send(path, init);
  if (res.status === 401 && errorCode(data) === "TOKEN_EXPIRED") {
    await refreshTokens();
    ({ res, data } = await send(path, init));
  }
  if (!res.ok) throw new ClientError(res.status, errorCode(data), errorDetails(data));
  return data as T;
}
