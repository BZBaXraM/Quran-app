import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type Answer,
  attemptResponseSchema,
  courseResponseSchema,
  type Exercise,
  isCorrect,
  lessonResponseSchema,
  placementResponseSchema,
  scoreOf,
} from "@oxu/shared";
import { and, eq } from "drizzle-orm";
import { runMigrations } from "../src/db/migrate";
import { audioAssets, lessonAttempts, lessons, user } from "../src/db/schema";
import { lessonStatuses, moduleStatus } from "../src/modules/lessons/access";
import { pickQuestions } from "../src/modules/lessons/placement";
import { createResolver } from "../src/modules/lessons/resolve";
import { readModules, seedLessons } from "../src/modules/lessons/seed";
import { findMistake } from "../src/modules/lessons/validate";
import { seedLetters } from "../src/modules/letters/service";
import { buildTranslit, importQuran } from "../src/modules/quran/import/service";
import { createVisitor, startTestServer, type TestServer } from "./server";

let api: TestServer;
let uploadDir: string;
beforeAll(async () => {
  uploadDir = await mkdtemp(join(tmpdir(), "oxu-audio-"));
  api = await startTestServer({ uploadDir });
  await runMigrations(api.db);
  await importQuran(api.db);
  await buildTranslit(api.db);
  await seedLetters(api.db);
  await seedLessons(api.db);
}, 60_000);
afterAll(async () => {
  await api.db.delete(user);
  await api.stop();
});

const modules = await readModules();
const contentOf = (slug: string) => {
  const lesson = modules.flatMap((m) => m.lessons).find((l) => l.slug === slug);
  if (!lesson) throw new Error(`Нет урока ${slug}`);
  return lesson;
};
function rightAnswer(exercise: Exercise): Answer {
  if (exercise.type === "read_aloud") return true;
  if (exercise.type === "match_forms") return exercise.pairs.map((_, i) => i);
  return exercise.answer;
}
const rightAnswers = (exercises: Exercise[]) =>
  Object.fromEntries(exercises.map((exercise, i) => [String(i), rightAnswer(exercise)]));

type Visitor = ReturnType<typeof createVisitor>;
async function signedUp() {
  const visitor = createVisitor(api);
  await visitor.signUp();
  return visitor;
}
const submit = (visitor: Visitor, slug: string, body: unknown) =>
  visitor.request("POST", `/api/v1/lessons/${slug}/attempts`, body);
async function pass(visitor: Visitor, slug: string) {
  const answers = rightAnswers(contentOf(slug).exercises);
  const res = await submit(visitor, slug, { id: crypto.randomUUID(), answers });
  return attemptResponseSchema.parse(await res.json());
}
const statusesOf = async (visitor: Visitor) => {
  const res = await visitor.request("GET", "/api/v1/course");
  const course = courseResponseSchema.parse(await res.json());
  return {
    modules: course.modules.map((m) => m.status),
    lessons: Object.fromEntries(
      course.modules.flatMap((m) => m.lessons.map((l) => [l.slug, l.status])),
    ),
  };
};
const open = async (visitor: Visitor, slug: string) =>
  (await visitor.request("GET", `/api/v1/lessons/${slug}`)).status;

describe("подсчёт балла", () => {
  test("округление вниз, пропуск неверен, read_aloud не считается", () => {
    expect(scoreOf([true, true, true, true, false])).toBe(80);
    expect(scoreOf([...Array(7).fill(true), false, false])).toBe(77);
    expect(scoreOf([true, null, null])).toBe(100);
    expect(scoreOf([null])).toBe(0);
    expect(isCorrect({ type: "read_aloud", prompt: { text: "ب" } }, false)).toBeNull();
  });

  test("сборка слова: одинаковые плитки взаимозаменяемы, одну дважды брать нельзя", () => {
    const exercise: Exercise = {
      type: "build_word",
      target: { word: "57:16:11" },
      tiles: ["a", "b", "a"],
      answer: [0, 1, 2],
    };
    expect(isCorrect(exercise, [2, 1, 0])).toBe(true);
    expect(isCorrect(exercise, [0, 1, 0])).toBe(false);
    expect(isCorrect(exercise, [0, 1])).toBe(false);
    expect(isCorrect(exercise, 0)).toBe(false);
    expect(isCorrect(exercise, undefined)).toBe(false);
  });
});

test("доступ: открыт первый непройденный, пройденные остаются открытыми", () => {
  expect(lessonStatuses([1, 2, 3], [])).toEqual(["available", "locked", "locked"]);
  expect(lessonStatuses([1, 2, 3], [1])).toEqual(["passed", "available", "locked"]);
  expect(lessonStatuses([9, 1, 2, 3], [1, 2])).toEqual([
    "available",
    "passed",
    "passed",
    "available",
  ]);
  expect(moduleStatus(["passed", "passed"])).toBe("passed");
  expect(moduleStatus(["passed", "locked"])).toBe("available");
  expect(moduleStatus(["locked", "locked"])).toBe("locked");
});

describe("файлы уроков", () => {
  test("без аудио в каждом уроке остаётся не меньше 8 упражнений", () => {
    for (const lesson of modules.flatMap((m) => m.lessons)) {
      const playable = lesson.exercises.filter((e) => e.type !== "listen_choose");
      expect(playable.length, lesson.slug).toBeGreaterThanOrEqual(8);
    }
  });

  test("в тексте объяснений нет арабского: он показывается только примерами", () => {
    const cards = modules.flatMap((m) => m.lessons.flatMap((l) => l.intro));
    for (const card of cards) expect(card.title + card.text).not.toMatch(/\p{Script=Arabic}/u);
  });

  test("модуль 1 знакомит со всеми 29 буквами по одному разу", () => {
    const items = modules[0]?.lessons.flatMap((lesson) => lesson.items) ?? [];
    expect(new Set(items).size).toBe(29);
    expect(items).toHaveLength(29);
  });

  test("на тест каждого модуля хватает разных вопросов", () => {
    for (const module of modules) {
      const all = module.lessons.flatMap((lesson) => lesson.exercises);
      const picked = pickQuestions(all, "a");
      expect(picked, module.slug).toHaveLength(15);
      expect(pickQuestions(all, "a")).toEqual(picked);
      expect(pickQuestions(all, "b")).not.toEqual(picked);
    }
  });

  test("проверка сида ловит неверный ответ", async () => {
    const wrong: Exercise[] = [
      { type: "see_choose_translit", prompt: { text: "ب" }, options: ["tə", "bə"], answer: 0 },
      { type: "see_choose_translit", prompt: { text: "ب" }, options: ["b", "bə"], answer: 0 },
      {
        type: "translit_choose_arabic",
        prompt: "2:183:8",
        options: [{ word: "16:48:5" }, { word: "2:183:8" }],
        answer: 0,
      },
      {
        type: "match_forms",
        pairs: [
          { isolated: "ب", form: "ت" },
          { isolated: "ج", form: "ج" },
        ],
      },
      {
        type: "build_word",
        target: { word: "2:183:8" },
        tiles: ["ك", "ب", "ت"],
        answer: [0, 1, 2],
      },
    ];
    const resolver = await createResolver(api.db, { exercises: wrong });
    for (const exercise of wrong) expect(findMistake(exercise, resolver)).toBeString();
  });
});

describe("отрезок аята и правило", () => {
  const open = async (exercises: Exercise[], base?: string) => {
    const resolver = await createResolver(api.db, { exercises }, base);
    return { resolver, mistakes: exercises.map((e) => findMistake(e, resolver)) };
  };

  test("текст, транскрипция и запись отрезка", async () => {
    const { resolver } = await open([{ type: "read_aloud", prompt: { word: "112:1:1-4" } }]);
    expect(resolver.arabic({ word: "112:1:1-4" }).translit).toBe("qul huvə llāhu əḥəd");
    expect(resolver.arabic({ word: "112:1:1-4" }).text.split(" ")).toHaveLength(4);
    for (const word of ["112:1:1-5", "112:1:3-2", "112:9:1"]) {
      expect(open([{ type: "read_aloud", prompt: { word } }])).rejects.toThrow(word);
    }
  });

  test("правило сверяется с текстом", async () => {
    const rule = (word: string, answer: number): Exercise => ({
      type: "choose_rule",
      prompt: { word },
      options: ["qalqala", "ghunna", "madd_muttasil"],
      answer,
    });
    const { mistakes } = await open([rule("112:3:4", 0), rule("112:3:4", 1), rule("112:2:1", 0)]);
    expect(mistakes).toEqual([null, "answer", "answer"]);
  });
});

describe("курс", () => {
  test("гость: открыт только первый урок, ответы не принимаются", async () => {
    const guest = createVisitor(api);
    const { modules, lessons } = await statusesOf(guest);
    expect(modules).toEqual(["available", ...Array(7).fill("locked")]);
    expect(Object.values(lessons).filter((s) => s === "available")).toHaveLength(1);
    const res = await guest.request("GET", "/api/v1/lessons/herfler-1");
    const lesson = lessonResponseSchema.parse(await res.json());
    expect(lesson.exercises.length).toBeGreaterThanOrEqual(8);
    expect(lesson.exercises.map((e) => e.exercise.type)).not.toContain("listen_choose");
    expect(await open(guest, "herfler-2")).toBe(401);
    expect(await open(guest, "nope")).toBe(404);
    expect((await submit(guest, "herfler-1", {})).status).toBe(401);
  });

  test("новый ученик проходит урок 1, и урок 2 открывается", async () => {
    const visitor = await signedUp();
    expect(await open(visitor, "herfler-2")).toBe(403);
    const early = { id: crypto.randomUUID(), answers: {} };
    const locked = await submit(visitor, "herfler-2", early);
    expect(locked.status).toBe(403);
    expect(await locked.json()).toMatchObject({ error: { code: "LESSON_LOCKED" } });

    const result = await pass(visitor, "herfler-1");
    expect(result).toMatchObject({ score: 100, passed: true, nextLesson: { slug: "herfler-2" } });
    expect(await open(visitor, "herfler-2")).toBe(200);
    expect(await open(visitor, "herfler-3")).toBe(403);
    expect((await statusesOf(visitor)).lessons).toMatchObject({
      "herfler-1": "passed",
      "herfler-2": "available",
      "herfler-3": "locked",
    });
  });

  test("поддельный балл не влияет на результат", async () => {
    const visitor = await signedUp();
    const id = crypto.randomUUID();
    const forged = { id, answers: {}, score: 100, passed: true, results: [true] };
    const res = await submit(visitor, "herfler-1", forged);
    expect(await res.json()).toEqual({ score: 0, passed: false, nextLesson: null });
    const [row] = await api.db.select().from(lessonAttempts).where(eq(lessonAttempts.id, id));
    expect(row).toMatchObject({ score: 0, passed: false });
    expect(await open(visitor, "herfler-2")).toBe(403);
  });

  test("порог 80 %: два неверных ответа из девяти не проходят, один проходит", async () => {
    const visitor = await signedUp();
    const { exercises } = contentOf("herfler-1");
    const graded = exercises.flatMap((e, i) =>
      e.type === "read_aloud" || e.type === "listen_choose" ? [] : [String(i)],
    );
    expect(graded).toHaveLength(9);
    const attempt = async (mistakes: number) => {
      const answers = rightAnswers(exercises);
      for (const key of graded.slice(0, mistakes)) answers[key] = 99;
      const res = await submit(visitor, "herfler-1", { id: crypto.randomUUID(), answers });
      return res.json();
    };
    expect(await attempt(2)).toMatchObject({ score: 77, passed: false });
    expect(await attempt(1)).toMatchObject({ score: 88, passed: true });
    // Неудачная попытка после успешной урок не закрывает.
    expect(await attempt(9)).toMatchObject({ passed: false, nextLesson: { slug: "herfler-2" } });
    expect(await open(visitor, "herfler-2")).toBe(200);
  });

  test("повторная отправка возвращает прежний результат, чужой id не принимается", async () => {
    const visitor = await signedUp();
    const id = crypto.randomUUID();
    const answers = rightAnswers(contentOf("herfler-1").exercises);
    const send = (who: Visitor, body: unknown) => submit(who, "herfler-1", body);
    const [first, second] = await Promise.all([
      send(visitor, { id, answers }),
      send(visitor, { id, answers }),
    ]);
    expect(await first.json()).toEqual(await second.json());
    expect(await (await send(visitor, { id, answers: {} })).json()).toMatchObject({ score: 100 });
    const rows = await api.db.select().from(lessonAttempts).where(eq(lessonAttempts.id, id));
    expect(rows).toHaveLength(1);
    expect((await send(await signedUp(), { id, answers })).status).toBe(400);
  });

  test.each([{}, { id: "1", answers: {} }, { id: crypto.randomUUID(), answers: { 0: "x" } }])(
    "неверные данные попытки: %p",
    async (body) => {
      expect((await submit(await signedUp(), "herfler-1", body)).status).toBe(400);
    },
  );

  test("прогресс ученика А не виден ученику Б", async () => {
    await pass(await signedUp(), "herfler-1");
    expect(await open(await signedUp(), "herfler-2")).toBe(403);
  });

  test("загруженное аудио включает listen_choose в урок и в балл", async () => {
    const listen = contentOf("herfler-1").exercises.find((e) => e.type === "listen_choose");
    if (listen?.type !== "listen_choose") throw new Error("Нет listen_choose");
    await Bun.write(join(uploadDir, "x.mp3"), "audio");
    await api.db.insert(audioAssets).values({ key: listen.audioKey, path: "x.mp3" });
    try {
      const visitor = await signedUp();
      const res = await visitor.request("GET", "/api/v1/lessons/herfler-1");
      const lesson = lessonResponseSchema.parse(await res.json());
      const shown = lesson.exercises.find((e) => e.exercise.type === "listen_choose");
      if (shown?.exercise.type !== "listen_choose") throw new Error("Упражнение не показано");
      const audio = await visitor.request("GET", shown.exercise.audio.url);
      expect(await audio.text()).toBe("audio");
      const answers = rightAnswers(contentOf("herfler-1").exercises);
      delete answers[shown.key];
      const body = { id: crypto.randomUUID(), answers };
      expect(await (await submit(visitor, "herfler-1", body)).json()).toMatchObject({ score: 90 });
    } finally {
      await api.db.delete(audioAssets);
    }
  });

  test("снятый с публикации урок не показывается и не мешает идти дальше", async () => {
    const hide = (isPublished: boolean) =>
      api.db.update(lessons).set({ isPublished }).where(eq(lessons.slug, "herfler-2"));
    const visitor = await signedUp();
    await hide(false);
    try {
      const result = await pass(visitor, "herfler-1");
      expect(result.nextLesson?.slug).toBe("herfler-3");
      expect(await open(visitor, "herfler-2")).toBe(404);
    } finally {
      await hide(true);
    }
  });
});

describe("тест для пропуска модуля", () => {
  const path = (slug: string) => `/api/v1/modules/${slug}/placement`;

  async function questions(visitor: Visitor, slug: string, id: string) {
    const res = await visitor.request("GET", `${path(slug)}?id=${id}`);
    const text = await res.text();
    return { text, ...placementResponseSchema.parse(JSON.parse(text)) };
  }
  const answersFor = (slug: string, id: string) => {
    const all = modules.find((m) => m.slug === slug)?.lessons.flatMap((l) => l.exercises) ?? [];
    return rightAnswers(pickQuestions(all, id));
  };

  test("15 вопросов без правильных ответов; 14 верных открывают следующий модуль", async () => {
    const visitor = await signedUp();
    await pass(visitor, "herfler-1");
    const id = crypto.randomUUID();
    const quiz = await questions(visitor, "herfler", id);
    expect(quiz.questions).toHaveLength(15);
    expect(quiz.text).not.toContain('"answer"');

    const send = async (mistakes: number) => {
      const answers = answersFor("herfler", id);
      for (let i = 0; i < mistakes; i++) answers[i] = 99;
      const res = await visitor.request("POST", path("herfler"), { id, answers, score: 100 });
      return res.json();
    };
    expect(await send(2)).toEqual({ score: 86, passed: false, nextLesson: null });
    expect((await statusesOf(visitor)).modules.slice(0, 3)).toEqual([
      "available",
      "locked",
      "locked",
    ]);
    expect(await send(1)).toMatchObject({
      score: 93,
      passed: true,
      nextLesson: { slug: "formalar-1" },
    });
    expect((await statusesOf(visitor)).modules.slice(0, 3)).toEqual([
      "passed",
      "available",
      "locked",
    ]);

    // Повтор не добавляет строк, а урок, пройденный раньше, сохраняет свою попытку.
    const count = () =>
      api.db.$count(
        lessonAttempts,
        and(eq(lessonAttempts.passed, true), eq(lessonAttempts.score, 93)),
      );
    const before = await count();
    await send(1);
    expect(await count()).toBe(before);
  });

  test("закрытый модуль, гость, неизвестный модуль, неверный id", async () => {
    const visitor = await signedUp();
    const id = crypto.randomUUID();
    const status = async (who: Visitor, url: string) => (await who.request("GET", url)).status;
    expect(await status(visitor, `${path("formalar")}?id=${id}`)).toBe(403);
    expect(await status(createVisitor(api), `${path("herfler")}?id=${id}`)).toBe(401);
    expect(await status(visitor, `${path("nope")}?id=${id}`)).toBe(404);
    expect(await status(visitor, path("herfler"))).toBe(400);
    const forged = { id, answers: answersFor("formalar", id) };
    expect((await visitor.request("POST", path("formalar"), forged)).status).toBe(403);
  });
});
