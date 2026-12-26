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
  const res = await fetch(`/api${path}`, init).catch(() => {
    throw new ClientError(0, "NETWORK");
  });
  const data: unknown = res.status === 204 ? undefined : await res.json().catch(() => null);
  if (!res.ok) throw new ClientError(res.status, errorCode(data), errorDetails(data));
  return data as T;
}
