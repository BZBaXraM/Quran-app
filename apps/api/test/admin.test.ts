import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  adminAudioListSchema,
  adminAyahSchema,
  adminLessonListSchema,
  adminLessonSchema,
  adminOverrideListSchema,
  dashboardResponseSchema,
  type ErrorResponse,
  MAX_AUDIO_BYTES,
  type Settings,
  surahResponseSchema,
} from "@oxu/shared";
import { eq } from "drizzle-orm";
import { runMigrations } from "../src/db/migrate";
import {
  audioAssets,
  ayahs,
  lessonAttempts,
  lessons,
  translitOverrides,
  user,
} from "../src/db/schema";
import { grantAdmin } from "../src/modules/account/repo";
import { isMp3 } from "../src/modules/admin/mp3";
import { chooseOffer } from "../src/modules/dashboard/service";
import { seedLessons } from "../src/modules/lessons/seed";
import { seedLetters } from "../src/modules/letters/service";
import { buildTranslit, importQuran } from "../src/modules/quran/import/service";
import { createRevalidate } from "../src/revalidate";
import { createVisitor, startTestServer, type TestServer } from "./server";

let api: TestServer;
let uploadDir: string;
let revalidated: number[] = [];
let isWebUp = true;
type Visitor = ReturnType<typeof createVisitor>;
let admin: Visitor;

beforeAll(async () => {
  uploadDir = await mkdtemp(join(tmpdir(), "oxu-admin-"));
  const revalidate = async (surahId: number) => {
    revalidated.push(surahId);
    return isWebUp;
  };
  api = await startTestServer({ uploadDir, revalidate });
  await runMigrations(api.db);
  await importQuran(api.db);
  await buildTranslit(api.db);
  await seedLetters(api.db);
  await api.db.update(lessons).set({ editedAt: null });
  await seedLessons(api.db);
  admin = createVisitor(api);
  const { email } = await admin.signUp();
  await grantAdmin(api.db, email);
}, 60_000);
beforeEach(() => {
  revalidated = [];
  isWebUp = true;
});
afterAll(async () => {
  await api.db.delete(translitOverrides);
  await api.db.delete(audioAssets);
  await api.db.update(ayahs).set({ translitReviewed: false });
  await api.db.update(lessons).set({ editedAt: null });
  await seedLessons(api.db);
  await buildTranslit(api.db);
  await api.db.delete(user);
  await api.stop();
});

const call = async (method: string, path: string, body?: unknown, who = admin) =>
  who.request(method, `/api/v1/admin${path}`, body);

test("обычный ученик получает 403 на все пути /admin/*, гость 401", async () => {
  const pupil = createVisitor(api);
  await pupil.signUp();
  const paths = [
    ["GET", "/lessons"],
    ["GET", "/lessons/herfler-1"],
    ["PUT", "/lessons/herfler-1"],
    ["GET", "/audio"],
    ["POST", "/audio"],
    ["GET", "/translit"],
    ["GET", "/translit/1/1"],
    ["PUT", "/translit/1"],
    ["DELETE", "/translit/1"],
    ["PUT", "/ayahs/1/reviewed"],
    ["GET", "/nope"],
    ["GET", ""],
  ] as const;
  for (const [method, path] of paths) {
    const body = method === "GET" ? undefined : {};
    const res = await call(method, path, body, pupil);
    expect(res.status, `${method} ${path}`).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect((await call(method, path, body, createVisitor(api))).status).toBe(401);
  }
  expect(await api.db.$count(translitOverrides)).toBe(0);
  expect((await call("GET", "/nope")).status).toBe(404);
});

test("роль нельзя выдать себе, снятая роль перестаёт действовать сразу", async () => {
  const sly = createVisitor(api);
  await sly.signUp({ role: "admin" });
  expect((await call("GET", "/lessons", undefined, sly)).status).toBeOneOf([401, 403]);
  const former = createVisitor(api);
  const { email } = await former.signUp();
  await grantAdmin(api.db, email);
  expect((await call("GET", "/lessons", undefined, former)).status).toBe(200);
  await api.db.update(user).set({ role: "user" }).where(eq(user.email, email));
  expect((await call("GET", "/lessons", undefined, former)).status).toBe(403);
});

describe("правка транскрипции", () => {
  const ayahOf = async (ref: string) => {
    const res = await call("GET", `/translit/${ref}`);
    return adminAyahSchema.parse(await res.json());
  };
  const published = async (surah: number, ayah: number) => {
    const res = await admin.request("GET", `/api/v1/surahs/${surah}`);
    return surahResponseSchema.parse(await res.json()).ayahs[ayah - 1];
  };

  test("правка видна в суре, переживает пересборку и отменяется", async () => {
    const [word, neighbour] = (await ayahOf("11/41")).words;
    if (!word) throw new Error("Нет слова");
    const path = `/translit/${word.wordId}`;
    const saved = await call("PUT", path, { translitFull: "  test-ḥē ", note: "imalə" });
    expect(await saved.json()).toEqual({ isPublished: true });
    expect(revalidated).toEqual([11]);
    const shown = async () => (await published(11, 41))?.words[0];
    expect(await shown()).toMatchObject({ translitFull: "test-ḥē", translitSimple: "test-he" });
    expect((await published(11, 41))?.words[1]?.translitFull).toBe(neighbour?.translitFull);

    await buildTranslit(api.db);
    expect(await shown()).toMatchObject({ translitFull: "test-ḥē" });
    const list = adminOverrideListSchema.parse(await (await call("GET", "/translit")).json());
    expect(list.overrides).toMatchObject([
      { ref: "11:41:1", translitFull: "test-ḥē", note: "imalə" },
    ]);
    const [row] = await api.db.select().from(translitOverrides);
    expect(row?.authorId).toBeString();

    await call("DELETE", path);
    expect(await shown()).toMatchObject({ translitFull: word.translitFull });
    expect((await ayahOf("11/41")).words[0]).toEqual(word);
    expect(revalidated).toEqual([11, 11]);
  });

  test("последнее слово аята после отмены снова читается с остановкой", async () => {
    const word = (await ayahOf("1/2")).words.at(-1);
    await call("PUT", `/translit/${word?.wordId}`, { translitFull: "x" });
    await call("DELETE", `/translit/${word?.wordId}`);
    expect((await ayahOf("1/2")).words.at(-1)).toEqual(word);
  });

  test("если Next.js не ответил, правка сохранена и об этом сказано", async () => {
    isWebUp = false;
    const res = await call("PUT", "/translit/1", { translitFull: "bismi" });
    expect(await res.json()).toEqual({ isPublished: false });
    expect((await published(1, 1))?.words[0]?.translitFull).toBe("bismi");
    await call("DELETE", "/translit/1");
  });

  test.each([
    {},
    { translitFull: "" },
    { translitFull: "بسم" },
    { translitFull: "<b>" },
    { translitFull: "a b" },
  ])("негодная правка %p", async (body) => {
    expect((await call("PUT", "/translit/1", body)).status).toBe(400);
    expect(revalidated).toEqual([]);
  });

  test("несуществующие слово и аят", async () => {
    expect((await call("PUT", "/translit/99999", { translitFull: "a" })).status).toBe(404);
    expect((await call("DELETE", "/translit/99999")).status).toBe(404);
    expect((await call("GET", "/translit/1/8")).status).toBe(404);
    expect((await call("GET", "/translit/115/1")).status).toBe(400);
    expect((await call("PUT", "/ayahs/6237/reviewed", { reviewed: true })).status).toBe(404);
  });

  test("отметка учителя", async () => {
    await call("PUT", "/ayahs/1/reviewed", { reviewed: true });
    expect((await published(1, 1))?.translitReviewed).toBe(true);
    expect((await published(1, 2))?.translitReviewed).toBe(false);
    expect(revalidated).toEqual([1]);
  });
});

describe("уроки", () => {
  const open = async (slug: string) =>
    adminLessonSchema.parse(await (await call("GET", `/lessons/${slug}`)).json());

  test("правка сохраняется, и сид её не затирает", async () => {
    const { lesson, words } = await open("sure-112");
    expect(words.find((word) => word.ref === "112:1:1-4")?.translit).toBe("qul huvə llāhu əḥəd");
    const { slug, ...input } = lesson;
    const res = await call("PUT", `/lessons/${slug}`, { ...input, titleAz: "Yeni ad" });
    expect(res.status).toBe(200);
    await seedLessons(api.db);
    expect((await open(slug)).lesson).toEqual({ ...lesson, titleAz: "Yeni ad" });
    const list = adminLessonListSchema.parse(await (await call("GET", "/lessons")).json());
    expect(list.lessons.filter((l) => l.isEdited).map((l) => l.slug)).toEqual([slug]);
  });

  test("ошибка в упражнении называет его номер, урок не меняется", async () => {
    const { lesson } = await open("tecvid-1");
    const send = async (patch: object) => {
      const { slug, ...input } = lesson;
      const res = await call("PUT", `/lessons/${slug}`, { ...input, ...patch });
      return {
        status: res.status,
        details: ((await res.json()) as Partial<ErrorResponse>).error?.details,
      };
    };
    const [first, ...rest] = lesson.exercises;
    if (first?.type !== "choose_rule") throw new Error("Другой тип упражнения");
    const wrong = { ...first, answer: (first.answer + 1) % first.options.length };
    expect(await send({ exercises: [wrong, ...rest] })).toEqual({
      status: 400,
      details: { problem: "answer", exercise: 1, value: null },
    });
    for (const patch of [
      { items: ["word:1:1:99"] },
      { items: ["letter:nope"] },
      { exercises: [{ ...first, prompt: { word: "1:1:3-2" } }, ...rest] },
      { intro: [{ title: "a", text: "b", examples: [{ text: "abc" }] }] },
    ]) {
      expect(await send(patch)).toMatchObject({ status: 400, details: { problem: "ref" } });
    }
    expect((await send({ exercises: rest.slice(0, 3) })).status).toBe(400);
    expect((await open("tecvid-1")).lesson).toEqual(lesson);
    expect((await call("PUT", "/lessons/nope", { ...lesson })).status).toBe(404);
  });
});

describe("аудио", () => {
  /** Заголовок кадра MPEG-1 Layer III, 128 кбит/с, 44,1 кГц. */
  const FRAME = [0xff, 0xfb, 0x90, 0x00];
  const mp3 = (size = 417) => new Uint8Array(size).fill(0).map((_, i) => FRAME[i] ?? 0);

  async function upload(key: string, bytes: Uint8Array, who = admin) {
    const form = new FormData();
    form.set("key", key);
    form.set("file", new File([bytes as Uint8Array<ArrayBuffer>], "../../evil.sh"));
    return fetch(`${api.url}/admin/audio`, {
      method: "POST",
      headers: { Cookie: who.cookie },
      body: form,
    });
  }

  test("загрузка, проигрывание и замена", async () => {
    const res = await upload("letter:ba", mp3());
    const [asset] = adminAudioListSchema.parse(await res.json()).assets;
    expect(asset?.url).toMatch(/^\/api\/v1\/audio\/[0-9a-f-]{36}\.mp3$/);
    const played = await admin.request("GET", asset?.url ?? "");
    expect(played.headers.get("content-type")).toBe("audio/mpeg");
    expect(await played.bytes()).toEqual(mp3());
    await upload("letter:ba", mp3(500));
    expect(await readdir(uploadDir)).toHaveLength(1);
    const list = adminAudioListSchema.parse(await (await call("GET", "/audio")).json());
    expect(list.assets).toHaveLength(1);
    expect(list.assets[0]?.url).not.toBe(asset?.url);
  });

  test("не MP3, чужой ключ, слишком большой файл, битая форма", async () => {
    const before = await readdir(uploadDir);
    expect((await upload("letter:ba", new TextEncoder().encode("<script>"))).status).toBe(400);
    expect((await upload("letter:nope", mp3())).status).toBe(400);
    expect((await upload("../x", mp3())).status).toBe(400);
    expect((await upload("letter:ba", mp3(MAX_AUDIO_BYTES + 1))).status).toBe(400);
    expect((await upload("letter:ba", mp3(MAX_AUDIO_BYTES * 2))).status).toBe(400);
    expect((await call("POST", "/audio", { key: "letter:ba" })).status).toBe(400);
    expect(await readdir(uploadDir)).toEqual(before);
    expect((await upload("letter:ta", mp3(MAX_AUDIO_BYTES))).status).toBe(200);
  });

  test("MP3 с тегом ID3 и без него", () => {
    const tag = [...new TextEncoder().encode("ID3"), 4, 0, 0, 0, 0, 1, 2];
    const padding = Array<number>(130).fill(0);
    expect(isMp3(new Uint8Array([...tag, ...padding, ...FRAME]))).toBe(true);
    expect(isMp3(new Uint8Array([...tag, ...padding, 1, 2, 3]))).toBe(false);
    expect(isMp3(new Uint8Array([0xff, 0xf1, 0x50]))).toBe(false); // AAC
    expect(isMp3(new Uint8Array())).toBe(false);
  });
});

test("сброс кеша: адрес, секрет, ошибки", async () => {
  const seen: unknown[] = [];
  let status = 204;
  const web = Bun.serve({
    port: 0,
    async fetch(req) {
      const path = new URL(req.url).pathname;
      seen.push([path, req.headers.get("authorization"), await req.json()]);
      return new Response(null, { status });
    },
  });
  const revalidate = createRevalidate(web.url.href, "secret");
  expect(await revalidate(11)).toBe(true);
  expect(seen).toEqual([["/internal/revalidate", "Bearer secret", { tag: "surah-11" }]]);
  status = 401;
  expect(await revalidate(11)).toBe(false);
  await web.stop(true);
  expect(await revalidate(11)).toBe(false);
});

describe("предложение убрать транскрипцию", () => {
  test.each<[string[], Settings["translitVisibility"], "tap" | "hidden" | null, unknown]>([
    [[], "always", null, null],
    [["sukun"], "always", null, "tap"],
    [["sukun"], "always", "tap", null],
    [["sukun"], "tap", null, null],
    [["sukun", "sureler"], "always", "tap", "hidden"],
    [["sukun", "sureler"], "tap", null, "hidden"],
    [["sukun", "sureler"], "tap", "hidden", null],
    [["sukun", "sureler"], "always", "hidden", null],
    [["sukun", "sureler"], "hidden", null, null],
  ])("пройдено %p, показ %s, отказ %s: %s", (passed, visibility, declined, expected) => {
    expect(chooseOffer(passed, visibility, declined)).toBe(expected as "tap");
  });

  test("отказ запоминается и настройку не меняет", async () => {
    const pupil = createVisitor(api);
    const { email } = await pupil.signUp();
    const [row] = await api.db.select({ id: user.id }).from(user).where(eq(user.email, email));
    const all = await api.db.select({ id: lessons.id, slug: lessons.slug }).from(lessons);
    await api.db.insert(lessonAttempts).values(
      all
        .filter(({ slug }) => slug.startsWith("sukun-"))
        .map(({ id: lessonId }) => ({
          id: crypto.randomUUID(),
          userId: row?.id ?? "",
          lessonId,
          answers: {},
          score: 100,
          passed: true,
        })),
    );
    const offer = async () => {
      const res = await pupil.request("GET", "/api/v1/dashboard");
      return dashboardResponseSchema.parse(await res.json()).translitOffer;
    };
    expect(await offer()).toBe("tap");
    const decline = (body: unknown) =>
      pupil.request("POST", "/api/v1/dashboard/declined-offer", body);
    expect((await decline({ offer: "always" })).status).toBe(400);
    expect((await decline({ offer: "tap" })).status).toBe(204);
    expect(await offer()).toBeNull();
    const settings = await (await pupil.request("GET", "/api/v1/settings")).json();
    expect(settings).toMatchObject({ translitVisibility: "always" });
    expect(settings).not.toHaveProperty("declinedOffer");
  });
});
