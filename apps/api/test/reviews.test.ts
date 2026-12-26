import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { dashboardResponseSchema, dueResponseSchema, reviewResponseSchema } from "@oxu/shared";
import { eq } from "drizzle-orm";
import { runMigrations } from "../src/db/migrate";
import { cards, reviewLogs, user } from "../src/db/schema";
import { readModules, seedLessons } from "../src/modules/lessons/seed";
import { seedLetters } from "../src/modules/letters/service";
import { dayBounds, localDay, streakOf } from "../src/modules/progress/days";
import { buildTranslit, importQuran } from "../src/modules/quran/import/service";
import { addCards } from "../src/modules/reviews/service";
import { createVisitor, startTestServer, type TestServer } from "./server";

const BAKU = "Asia/Baku"; // UTC+4 круглый год
const NEW_YORK = "America/New_York";
const at = (iso: string) => new Date(iso);

let now = at("2026-12-27T08:00:00Z");
let api: TestServer;
beforeAll(async () => {
  api = await startTestServer({ now: () => now });
  await runMigrations(api.db);
  await importQuran(api.db);
  await buildTranslit(api.db);
  await seedLetters(api.db);
  await seedLessons(api.db);
}, 60_000);
beforeEach(() => {
  now = at("2026-12-27T08:00:00Z");
});
afterAll(async () => {
  await api.db.delete(user);
  await api.stop();
});

const allItems = (await readModules()).flatMap((m) => m.lessons.flatMap((l) => l.items));

async function student(items: string[] = [], settings: Record<string, unknown> = {}) {
  const visitor = createVisitor(api);
  const { email } = await visitor.signUp();
  const [row] = await api.db.select({ id: user.id }).from(user).where(eq(user.email, email));
  const id = row?.id ?? "";
  await visitor.request("PATCH", "/api/v1/settings", settings);
  await addCards(api.db, id, items, now);
  const due = async () => {
    const res = await visitor.request("GET", "/api/v1/reviews/due");
    return dueResponseSchema.parse(await res.json()).cards;
  };
  const rate = async (cardId: string, rating: number, logId?: string) => {
    const body = { rating, id: logId };
    const res = await visitor.request("POST", `/api/v1/reviews/${cardId}`, body);
    return reviewResponseSchema.parse(await res.json());
  };
  const dashboard = async () => {
    const res = await visitor.request("GET", "/api/v1/dashboard");
    return dashboardResponseSchema.parse(await res.json());
  };
  return { id, visitor, due, rate, dashboard };
}

describe("дни", () => {
  test("граница полуночи в Баку и Нью-Йорке", () => {
    // 19:59 UTC это 23:59 в Баку, через минуту там уже следующий день.
    expect(localDay(at("2026-12-27T19:59:59Z"), BAKU)).toBe("2026-12-27");
    expect(localDay(at("2026-12-27T20:00:00Z"), BAKU)).toBe("2026-12-28");
    expect(localDay(at("2026-12-28T04:59:59Z"), NEW_YORK)).toBe("2026-12-27");
    expect(localDay(at("2026-12-28T05:00:00Z"), NEW_YORK)).toBe("2026-12-28");
  });

  test("при переводе часов в Нью-Йорке день длится 23 и 25 часов", () => {
    const hours = (iso: string) => {
      const { start, end } = dayBounds(at(iso), NEW_YORK);
      return (end.getTime() - start.getTime()) / 3_600_000;
    };
    expect(hours("2026-03-08T12:00:00Z")).toBe(23);
    expect(hours("2026-11-01T12:00:00Z")).toBe(25);
    expect(hours("2026-12-27T12:00:00Z")).toBe(24);
  });

  test("серия: сегодня ещё не занимался, пропуск, переход через год", () => {
    const today = "2027-01-01";
    expect(streakOf([], today)).toEqual({ days: 0, isTodayDone: false });
    expect(streakOf([today], today)).toEqual({ days: 1, isTodayDone: true });
    expect(streakOf(["2026-12-31", "2026-12-30"], today)).toEqual({ days: 2, isTodayDone: false });
    expect(streakOf([today, "2026-12-31", "2026-12-29"], today).days).toBe(2);
    expect(streakOf(["2026-12-30"], today).days).toBe(0);
  });
});

describe("оценки", () => {
  test("Again возвращается в тот же день, Easy уходит дальше, чем Good", async () => {
    const { due, rate } = await student(allItems.slice(0, 4));
    // Проводим карточки через первые шаги: дальше сроки считаются днями.
    for (const card of await due()) await rate(card.id, 3);
    now = at("2026-12-27T08:15:00Z");
    for (const card of await due()) await rate(card.id, 3);
    now = at("2026-12-30T08:00:00Z");
    const [again, hard, good, easy] = await due();
    if (!again || !hard || !good || !easy) throw new Error("Нет карточек");
    const results = {
      again: await rate(again.id, 1),
      hard: await rate(hard.id, 2),
      good: await rate(good.id, 3),
      easy: await rate(easy.id, 4),
    };
    expect(results.again.isDueToday).toBe(true);
    expect(results.good.isDueToday).toBe(false);
    expect(results.again.dueAt < results.hard.dueAt).toBe(true);
    expect(results.hard.dueAt < results.good.dueAt).toBe(true);
    expect(results.good.dueAt < results.easy.dueAt).toBe(true);
    expect((await due()).map((card) => card.id)).toEqual([again.id]);
  });

  test("то же для новой карточки", async () => {
    const { due, rate } = await student(allItems.slice(0, 3));
    const [again, good, easy] = await due();
    const first = await rate(again?.id ?? "", 1);
    const second = await rate(good?.id ?? "", 3);
    const third = await rate(easy?.id ?? "", 4);
    expect(first.isDueToday).toBe(true);
    expect(second.dueAt < third.dueAt).toBe(true);
    expect(third.isDueToday).toBe(false);
  });

  test("повторная отправка с тем же id не засчитывается дважды", async () => {
    const { due, rate } = await student(allItems.slice(0, 1));
    const [card] = await due();
    const cardId = card?.id ?? "";
    const id = crypto.randomUUID();
    const [first, second] = await Promise.all([rate(cardId, 3, id), rate(cardId, 3, id)]);
    expect(second).toEqual(first);
    expect(await api.db.$count(reviewLogs, eq(reviewLogs.cardId, cardId))).toBe(1);
    const [row] = await api.db.select().from(cards).where(eq(cards.id, cardId));
    expect(row?.fsrs.reps).toBe(1);
  });

  test("чужая карточка, гость, неверная оценка", async () => {
    const owner = await student(allItems.slice(0, 1));
    const other = await student();
    const [card] = await owner.due();
    const path = `/api/v1/reviews/${card?.id}`;
    expect((await other.visitor.request("POST", path, { rating: 3 })).status).toBe(404);
    expect((await createVisitor(api).request("POST", path, { rating: 3 })).status).toBe(401);
    expect((await owner.visitor.request("POST", path, { rating: 5 })).status).toBe(400);
    expect((await owner.visitor.request("POST", "/api/v1/reviews/1", { rating: 3 })).status).toBe(
      400,
    );
    expect(await other.due()).toEqual([]);
    expect((await owner.due())[0]?.isNew).toBe(true);
    for (const url of ["/api/v1/reviews/due", "/api/v1/dashboard"]) {
      expect((await createVisitor(api).request("GET", url)).status).toBe(401);
    }
  });
});

describe("карточки на сегодня", () => {
  test("не больше нормы новых в день, норма обновляется в полночь ученика", async () => {
    const { due, rate } = await student(allItems.slice(0, 8), { newCardsPerDay: 3 });
    const first = await due();
    expect(first).toHaveLength(3);
    for (const card of first) await rate(card.id, 4);
    expect(await due()).toHaveLength(0);
    now = at("2026-12-27T19:59:00Z");
    expect(await due()).toHaveLength(0);
    now = at("2026-12-27T20:01:00Z"); // в Баку наступило 28-е
    const second = await due();
    expect(second).toHaveLength(3);
    expect(second.map((c) => c.id)).not.toContain(first[0]?.id);
  });

  test("карточка со сроком на вечер видна с утра, а завтрашняя нет", async () => {
    const { due, rate, id } = await student(allItems.slice(0, 1));
    const [card] = await due();
    await rate(card?.id ?? "", 4);
    const move = (iso: string) =>
      api.db
        .update(cards)
        .set({ dueAt: at(iso) })
        .where(eq(cards.userId, id));
    await move("2026-12-27T19:59:00Z");
    expect(await due()).toHaveLength(1);
    await move("2026-12-27T20:00:00Z");
    expect(await due()).toHaveLength(0);
  });

  test("буква, слог и слово показываются с транскрипцией; порядок как в уроке", async () => {
    const { due } = await student(["letter:ba", "syllable:sad:fatha", "word:2:183:8"]);
    const fronts = (await due()).map((card) => card.front);
    expect(fronts.map((front) => front.translit)).toEqual(["bə", "ṣa", "kutibə"]);
  });

  test("каждая карточка всех уроков показывается", async () => {
    const { due } = await student(allItems, { newCardsPerDay: 100 });
    const shown = await due();
    expect(shown).toHaveLength(Math.min(100, new Set(allItems).size));
    expect(shown.every((card) => card.front.text && card.front.translit)).toBe(true);
  });

  test("пройденный урок создаёт карточки один раз, непройденный не создаёт", async () => {
    const { visitor, due, id } = await student();
    const lesson = (await readModules())[0]?.lessons[0];
    if (!lesson) throw new Error("Нет урока");
    const submit = (answers: unknown) =>
      visitor.request("POST", `/api/v1/lessons/${lesson.slug}/attempts`, {
        id: crypto.randomUUID(),
        answers,
      });
    await submit({});
    expect(await due()).toHaveLength(0);
    const right = Object.fromEntries(
      lesson.exercises.flatMap((e, i) => ("answer" in e ? [[i, e.answer]] : [])),
    );
    await submit(right);
    await submit(right);
    expect(await due()).toHaveLength(lesson.items.length);
    expect(await api.db.$count(cards, eq(cards.userId, id))).toBe(lesson.items.length);
  });
});

describe("панель", () => {
  test("новый ученик", async () => {
    const { dashboard } = await student();
    expect(await dashboard()).toEqual({
      nextLesson: {
        slug: "herfler-1",
        titleAz: "əlif, bə, tə, s̱ə",
        moduleTitleAz: "Hərflər",
      },
      dueCount: 0,
      streak: { days: 0, isTodayDone: false },
      position: null,
      translitOffer: null,
    });
  });

  test.each([
    // Те же моменты времени, но календарные дни в городах разные.
    [BAKU, [1, 2, 2]],
    [NEW_YORK, [1, 1, 2]],
  ])("серия дней: %s", async (timezone, expected) => {
    const { due, rate, dashboard } = await student(allItems.slice(0, 1), { timezone });
    const cardId = (await due())[0]?.id ?? "";
    const seen: number[] = [];
    for (const moment of ["2026-12-27T19:00:00Z", "2026-12-27T21:00:00Z", "2026-12-28T06:00:00Z"]) {
      now = at(moment);
      await rate(cardId, 1);
      seen.push((await dashboard()).streak.days);
    }
    expect(seen).toEqual(expected as number[]);
  });

  test("серия не прерывается до конца следующего дня", async () => {
    const { due, rate, dashboard } = await student(allItems.slice(0, 1));
    await rate((await due())[0]?.id ?? "", 4);
    now = at("2026-12-28T19:59:00Z");
    expect((await dashboard()).streak).toEqual({ days: 1, isTodayDone: false });
    now = at("2026-12-28T20:00:00Z");
    expect((await dashboard()).streak).toEqual({ days: 0, isTodayDone: false });
  });
});
