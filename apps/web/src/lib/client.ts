/** Запросы из браузера. Код ошибки переводится в текст по messages/az.json, раздел errors. */
export class ClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** Express отвечает { error: { code } }, Better Auth отвечает { code }. */
function errorCode(body: unknown): string {
  const { error, code } = (body ?? {}) as { error?: { code?: string }; code?: string };
  return error?.code ?? code ?? "INTERNAL";
}

type Options = { body?: unknown; keepalive?: boolean };

export async function request<T = void>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  { body, keepalive = false }: Options = {},
): Promise<T> {
  const init: RequestInit = { method, keepalive };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers = { "Content-Type": "application/json" };
  }
  const res = await fetch(`/api${path}`, init).catch(() => {
    throw new ClientError(0, "NETWORK");
  });
  const data: unknown = res.status === 204 ? undefined : await res.json().catch(() => null);
  if (!res.ok) throw new ClientError(res.status, errorCode(data));
  return data as T;
}
