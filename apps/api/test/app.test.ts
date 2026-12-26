import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { errorResponseSchema, healthResponseSchema } from "@oxu/shared";
import { startTestServer } from "./server";

type TestServer = Awaited<ReturnType<typeof startTestServer>>;

describe("API", () => {
  let api: TestServer;
  beforeAll(async () => {
    api = await startTestServer();
  });
  afterAll(() => api.stop());

  test("GET /health отвечает ok, когда база доступна", async () => {
    const res = await fetch(`${api.url}/health`);
    expect(res.status).toBe(200);
    expect(healthResponseSchema.parse(await res.json())).toEqual({
      status: "ok",
      db: "ok",
    });
  });

  test("неизвестный путь даёт 404 в общем формате", async () => {
    const res = await fetch(`${api.url}/nope`);
    expect(res.status).toBe(404);
    expect(errorResponseSchema.parse(await res.json()).error.code).toBe("NOT_FOUND");
  });

  test.each([
    ["битый JSON", "{"],
    ["тело больше 100 КБ", JSON.stringify({ a: "x".repeat(101 * 1024) })],
  ])("%s даёт 400 VALIDATION", async (_name, body) => {
    const res = await fetch(`${api.url}/health`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    expect(res.status).toBe(400);
    expect(errorResponseSchema.parse(await res.json()).error.code).toBe("VALIDATION");
  });
});

test("GET /health отвечает 503, когда база недоступна", async () => {
  const api = await startTestServer({ databaseUrl: "postgres://oxu:oxu@localhost:1/oxu" });
  try {
    const res = await fetch(`${api.url}/health`);
    expect(res.status).toBe(503);
    expect(healthResponseSchema.parse(await res.json())).toEqual({
      status: "error",
      db: "error",
    });
  } finally {
    await api.stop();
  }
});
