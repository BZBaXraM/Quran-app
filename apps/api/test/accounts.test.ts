import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  bookmarksResponseSchema,
  DEFAULT_SETTINGS,
  readingPositionResponseSchema,
  settingsSchema,
} from "@oxu/shared";
import { eq, sql } from "drizzle-orm";
import { runMigrations } from "../src/db/migrate";
import {
  cards,
  lessonAttempts,
  lessons,
  reviewLogs,
  session,
  translitOverrides,
  user,
  verification,
} from "../src/db/schema";
import { describeError } from "../src/logger";
import { grantAdmin } from "../src/modules/account/repo";
import { seedLessons } from "../src/modules/lessons/seed";
import { seedLetters } from "../src/modules/letters/service";
import { buildTranslit, importQuran } from "../src/modules/quran/import/service";
import { newCard } from "../src/modules/reviews/schedule";
import { createVisitor, startTestServer, type TestServer } from "./server";

let api: TestServer;
beforeAll(async () => {
  api = await startTestServer();
  await runMigrations(api.db);
  await importQuran(api.db);
  await buildTranslit(api.db);
  await seedLetters(api.db);
  await seedLessons(api.db);
}, 30_000);
afterAll(async () => {
  await api.db.delete(user);
  await api.stop();
});

async function signedUp() {
  const visitor = createVisitor(api);
  const { email } = await visitor.signUp();
  const [row] = await api.db.select().from(user).where(eq(user.email, email));
  if (!row) throw new Error("Пользователь не создан");
  return { visitor, email, id: row.id };
}
type Visitor = ReturnType<typeof createVisitor>;

const bookmarksOf = async (visitor: Visitor) => {
  const res = await visitor.request("GET", "/api/v1/bookmarks");
  return bookmarksResponseSchema.parse(await res.json()).bookmarks.map((b) => b.ayahId);
};
const positionOf = async (visitor: Visitor) => {
  const res = await visitor.request("GET", "/api/v1/reading-position");
  return readingPositionResponseSchema.parse(await res.json()).position?.ayahId ?? null;
};
const settingsOf = async (visitor: Visitor) =>
  settingsSchema.parse(await (await visitor.request("GET", "/api/v1/settings")).json());

describe("вход", () => {
  test("регистрация, выход, вход", async () => {
    const { visitor, email } = await signedUp();
    expect((await visitor.request("GET", "/api/v1/settings")).status).toBe(200);
    await visitor.request("POST", "/api/auth/sign-out", {});
    expect((await visitor.request("GET", "/api/v1/settings")).status).toBe(401);
    const wrong = { email, password: "wrong-password" };
    expect((await visitor.request("POST", "/api/auth/sign-in/email", wrong)).status).toBe(401);
    const right = { email, password: "correct-password" };
    expect((await visitor.request("POST", "/api/auth/sign-in/email", right)).status).toBe(200);
    expect((await visitor.request("GET", "/api/v1/settings")).status).toBe(200);
  });

  test("cookie сессии: httpOnly, sameSite=lax", async () => {
    const res = await createVisitor(api).request("POST", "/api/auth/sign-up/email", {
      name: "Test",
      email: `${crypto.randomUUID()}@example.com`,
      password: "correct-password",
    });
    const cookie = res.headers.getSetCookie().find((c) => c.includes("session_token"));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  test("роль нельзя выбрать при регистрации, её выдаёт только скрипт", async () => {
    const visitor = createVisitor(api);
    const { email } = await visitor.signUp({ role: "admin" });
    const roles = await api.db.select({ role: user.role }).from(user).where(eq(user.role, "admin"));
    expect(roles).toHaveLength(0);
    const honest = await signedUp();
    await honest.visitor.request("POST", "/api/auth/update-user", { role: "admin" });
    expect(await api.db.select().from(user).where(eq(user.role, "admin"))).toHaveLength(0);
    expect(await grantAdmin(api.db, honest.email.toUpperCase())).toBe(true);
    expect(await grantAdmin(api.db, `nobody-${email}`)).toBe(false);
  });

  test("в сессии нет IP и браузера", async () => {
    const { id } = await signedUp();
    const [row] = await api.db.select().from(session).where(eq(session.userId, id));
    expect(row).toMatchObject({ ipAddress: null, userAgent: null });
  });

  test("сброс пароля: письмо со ссылкой, старые сессии закрыты, ссылка одноразовая", async () => {
    const { visitor, email } = await signedUp();
    const guest = createVisitor(api);
    await guest.request("POST", "/api/auth/request-password-reset", { email });
    const letter = api.emails.findLast((e) => e.to === email);
    const token = letter?.text.match(/sifre-berpa\?token=(\S+)/)?.[1];
    expect(token).toBeTruthy();
    const body = { newPassword: "another-password", token };
    expect((await guest.request("POST", "/api/auth/reset-password", body)).status).toBe(200);
    expect((await guest.request("POST", "/api/auth/reset-password", body)).status).toBe(400);
    expect((await visitor.request("GET", "/api/v1/settings")).status).toBe(401);
    const login = { email, password: "another-password" };
    expect((await guest.request("POST", "/api/auth/sign-in/email", login)).status).toBe(200);
  });

  test("неизвестный email при сбросе не выдаёт себя", async () => {
    const { email } = await signedUp();
    const guest = createVisitor(api);
    const ask = async (address: string) => {
      const path = "/api/auth/request-password-reset";
      const res = await guest.request("POST", path, { email: address });
      return [res.status, await res.text()];
    };
    expect(await ask(`nobody-${email}`)).toEqual(await ask(email));
  });

  test("чужой сайт не может войти от имени посетителя", async () => {
    const { email } = await signedUp();
    const body = { email, password: "correct-password" };
    const headers = { Origin: "https://evil.example", Cookie: "a=b" };
    const guest = createVisitor(api);
    const res = await guest.request("POST", "/api/auth/sign-in/email", body, headers);
    expect(res.status).toBe(403);
  });
});

test("лимит тела 100 КБ действует и на /api/auth", async () => {
  const body = { email: "a@example.com", password: "x".repeat(110_000) };
  const res = await createVisitor(api).request("POST", "/api/auth/sign-in/email", body);
  expect(res.status).toBe(400);
  expect(await res.json()).toMatchObject({ error: { code: "VALIDATION" } });
});

test("описание ошибки базы не содержит личных данных", async () => {
  const { email, id } = await signedUp();
  const error = await api.db
    .insert(user)
    .values({ id: "duplicate", name: "Test", email })
    .then(
      () => null,
      (err: unknown) => err,
    );
  expect(String(error)).toContain(email);
  const described = JSON.stringify(describeError(error));
  expect(described).toContain("23505");
  expect(described).not.toContain(email);
  expect(described).not.toContain(id);
});

test("запрос к личным данным не продлевает сессию мимо cookie", async () => {
  const { visitor, id } = await signedUp();
  const expiresAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  await api.db.update(session).set({ expiresAt }).where(eq(session.userId, id));
  await visitor.request("GET", "/api/v1/settings");
  const stored = async () =>
    (await api.db.select().from(session).where(eq(session.userId, id)))[0]?.expiresAt;
  expect(await stored()).toEqual(expiresAt);
  const res = await visitor.request("GET", "/api/auth/get-session");
  expect((await stored())?.getTime()).toBeGreaterThan(expiresAt.getTime());
  expect(res.headers.getSetCookie().join()).toContain("session_token");
});

describe("личные данные", () => {
  test.each([
    ["GET", "/settings"],
    ["PATCH", "/settings"],
    ["GET", "/bookmarks"],
    ["PUT", "/bookmarks/1"],
    ["DELETE", "/bookmarks/1"],
    ["GET", "/reading-position"],
    ["PUT", "/reading-position"],
    ["DELETE", "/account"],
  ])("гость: %s %s даёт 401", async (method, path) => {
    const body = method === "GET" ? undefined : {};
    const res = await createVisitor(api).request(method, `/api/v1${path}`, body);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });

  test("настройки: по умолчанию, частичная правка, ответ не кешируется", async () => {
    const { visitor } = await signedUp();
    expect(await settingsOf(visitor)).toEqual(DEFAULT_SETTINGS);
    await visitor.request("PATCH", "/api/v1/settings", { theme: "dark" });
    await visitor.request("PATCH", "/api/v1/settings", { arabicSize: 40 });
    await visitor.request("PATCH", "/api/v1/settings", {});
    expect(await settingsOf(visitor)).toEqual({
      ...DEFAULT_SETTINGS,
      theme: "dark",
      arabicSize: 40,
    });
    const res = await visitor.request("GET", "/api/v1/settings");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  test.each([
    { arabicSize: 200 },
    { timezone: "Mars/Olympus" },
    { translitMode: "none" },
    { userId: "someone" },
  ])("настройки отклоняют %p", async (patch) => {
    const { visitor } = await signedUp();
    expect((await visitor.request("PATCH", "/api/v1/settings", patch)).status).toBe(400);
  });

  test("закладки: повтор безопасен, порядок по тексту, несуществующий аят", async () => {
    const { visitor } = await signedUp();
    for (const id of [262, 1, 262]) {
      expect((await visitor.request("PUT", `/api/v1/bookmarks/${id}`)).status).toBe(204);
    }
    expect(await bookmarksOf(visitor)).toEqual([1, 262]);
    await visitor.request("DELETE", "/api/v1/bookmarks/1");
    expect(await bookmarksOf(visitor)).toEqual([262]);
    expect((await visitor.request("PUT", "/api/v1/bookmarks/6237")).status).toBe(404);
    expect((await visitor.request("PUT", "/api/v1/bookmarks/abc")).status).toBe(400);
  });

  test("место чтения хранится одно, последнее", async () => {
    const { visitor } = await signedUp();
    expect(await positionOf(visitor)).toBeNull();
    for (const ayahId of [5, 6236]) {
      await visitor.request("PUT", "/api/v1/reading-position", { ayahId });
    }
    expect(await positionOf(visitor)).toBe(6236);
    const bad = await visitor.request("PUT", "/api/v1/reading-position", { ayahId: 6237 });
    expect(bad.status).toBe(404);
  });

  test("пользователь А не видит и не меняет данные пользователя Б", async () => {
    const a = await signedUp();
    const b = await signedUp();
    await b.visitor.request("PUT", "/api/v1/bookmarks/7");
    await b.visitor.request("PUT", "/api/v1/reading-position", { ayahId: 7 });
    await b.visitor.request("PATCH", "/api/v1/settings", { theme: "dark" });

    expect(await bookmarksOf(a.visitor)).toEqual([]);
    expect(await positionOf(a.visitor)).toBeNull();
    expect((await settingsOf(a.visitor)).theme).toBe("system");

    // А действует от своего имени и подставляет чужой userId всюду, куда можно.
    const query = `?userId=${b.id}`;
    await a.visitor.request("DELETE", `/api/v1/bookmarks/7${query}`, { userId: b.id });
    await a.visitor.request("PUT", `/api/v1/bookmarks/8${query}`, { userId: b.id });
    await a.visitor.request("PUT", `/api/v1/reading-position${query}`, { ayahId: 8 });
    await a.visitor.request("PATCH", `/api/v1/settings${query}`, { theme: "light" });
    const forged = { ayahId: 9, userId: b.id };
    const rejected = await a.visitor.request("PUT", "/api/v1/reading-position", forged);
    expect(rejected.status).toBe(400);

    expect(await bookmarksOf(b.visitor)).toEqual([7]);
    expect(await positionOf(b.visitor)).toBe(7);
    expect((await settingsOf(b.visitor)).theme).toBe("dark");
    expect(await bookmarksOf(a.visitor)).toEqual([8]);
  });
});

describe("удаление аккаунта", () => {
  /** Все таблицы, где есть ссылка на user.id: новая таблица попадёт в проверку сама. */
  async function rowsOf(userId: string) {
    const refs = await api.db.execute<{ table: string; column: string }>(sql`
      select c.conrelid::regclass::text as table, a.attname as column
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
      where c.contype = 'f' and c.confrelid = '"user"'::regclass`);
    const counts: Record<string, number> = {};
    for (const { table, column } of refs) {
      const [row] = await api.db.execute<{ n: number }>(
        sql`select count(*)::int as n from ${sql.raw(table)} where ${sql.identifier(column)} = ${userId}`,
      );
      counts[table] = row?.n ?? 0;
    }
    return counts;
  }

  test("нужен верный пароль, затем не остаётся ни одной строки", async () => {
    const { visitor, email, id } = await signedUp();
    const other = await signedUp();
    await other.visitor.request("PUT", "/api/v1/bookmarks/1");
    await visitor.request("PUT", "/api/v1/bookmarks/1");
    await visitor.request("PUT", "/api/v1/reading-position", { ayahId: 1 });
    await visitor.request("PATCH", "/api/v1/settings", { theme: "dark" });
    await visitor.request("POST", "/api/auth/request-password-reset", { email });
    const override = { wordId: 1, translitFull: "bismi", authorId: id };
    await api.db.insert(translitOverrides).values(override);

    const tokensOf = () => api.db.select().from(verification).where(eq(verification.value, id));
    expect(await tokensOf()).toHaveLength(1);

    const [lesson] = await api.db.select({ id: lessons.id }).from(lessons);
    const attempt = { id: crypto.randomUUID(), userId: id, lessonId: lesson?.id ?? 0 };
    await api.db
      .insert(lessonAttempts)
      .values({ ...attempt, answers: {}, score: 0, passed: false });

    const card = { id: crypto.randomUUID(), itemKey: "letter:ba", dueAt: new Date() };
    await api.db.insert(cards).values({ ...card, userId: id, fsrs: newCard(card.dueAt) });
    const review = { rating: 3 };
    await visitor.request("POST", `/api/v1/reviews/${card.id}`, review); // и activity_days
    const logs = () => api.db.$count(reviewLogs, eq(reviewLogs.cardId, card.id));
    expect(await logs()).toBe(1);

    const before = await rowsOf(id);
    expect(Object.keys(before).length).toBeGreaterThanOrEqual(6);
    expect(Object.values(before).every((n) => n > 0)).toBe(true);

    const wrong = await visitor.request("DELETE", "/api/v1/account", { password: "wrong" });
    expect(wrong.status).toBe(403);
    expect((await visitor.request("DELETE", "/api/v1/account", {})).status).toBe(400);
    expect(await rowsOf(id)).toEqual(before);

    const { cookie } = visitor;
    const right = { password: "correct-password" };
    expect((await visitor.request("DELETE", "/api/v1/account", right)).status).toBe(204);
    expect(visitor.cookie).not.toContain("session_token");
    visitor.copyCookies(cookie);
    expect((await visitor.request("GET", "/api/v1/settings")).status).toBe(401);

    expect(Object.values(await rowsOf(id)).every((n) => n === 0)).toBe(true);
    expect(await api.db.select().from(user).where(eq(user.id, id))).toHaveLength(0);
    expect(await tokensOf()).toHaveLength(0);
    expect(await logs()).toBe(0);
    // Правка транскрипции остаётся, но без автора.
    const [kept] = await api.db.delete(translitOverrides).returning();
    expect(kept).toMatchObject({ wordId: 1, authorId: null });
    expect(await bookmarksOf(other.visitor)).toEqual([1]);
  });

  test("удаление в обход API закрыто", async () => {
    const { visitor } = await signedUp();
    expect((await visitor.request("POST", "/api/auth/delete-user", {})).status).toBe(404);
  });
});

describe("лимиты запросов", () => {
  const from = (ip: string) => ({ "X-Forwarded-For": ip });
  const login = { email: "nobody@example.com", password: "wrong-password" };

  test("вход: 10 попыток за 15 минут с одного IP", async () => {
    const guest = createVisitor(api);
    const attempt = (ip: string) =>
      guest.request("POST", "/api/auth/sign-in/email", login, from(ip));
    for (let i = 0; i < 10; i++) expect((await attempt("203.0.113.1")).status).toBe(401);
    const blocked = await attempt("203.0.113.1");
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toMatchObject({ error: { code: "RATE_LIMITED" } });
    // Подставленный слева адрес не помогает: верим только тому, что дописал прокси.
    expect((await attempt("198.51.100.9, 203.0.113.1")).status).toBe(429);
    expect((await attempt("203.0.113.2")).status).toBe(401);
  });

  test("остальное: 300 в минуту", async () => {
    const guest = createVisitor(api);
    const attempt = () => guest.request("GET", "/api/v1/nope", undefined, from("203.0.113.3"));
    const blocked: boolean[] = [];
    // Партиями: очередь новых соединений у системы короче трёхсот.
    for (let i = 0; i < 6; i++) {
      const batch = await Promise.all(Array.from({ length: 50 }, attempt));
      blocked.push(...batch.map((res) => res.status === 429));
    }
    expect(blocked).not.toContain(true);
    expect((await attempt()).status).toBe(429);
  });
});
