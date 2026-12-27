import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  errorResponseSchema,
  letterListResponseSchema,
  surahListResponseSchema,
  surahResponseSchema,
  tafsirResponseSchema,
} from "@oxu/shared";
import { createDb } from "../src/db/client";
import { runMigrations } from "../src/db/migrate";
import { parseEnv } from "../src/env";
import { seedLetters } from "../src/modules/letters/service";
import { parseTafsir } from "../src/modules/quran/import/parse";
import {
  buildTranslit,
  importQuran,
  importTafsir,
  importTimings,
  importTranslation,
} from "../src/modules/quran/import/service";
import { readSourceBytes } from "../src/modules/quran/import/sources";
import { startTestServer, type TestServer } from "./server";

describe("чтение", () => {
  let api: TestServer;
  let silent: TestServer;
  beforeAll(async () => {
    const db = createDb(parseEnv(process.env).DATABASE_URL);
    await runMigrations(db);
    await importQuran(db);
    await importTranslation(db);
    await importTafsir(db);
    await importTimings(db);
    await buildTranslit(db);
    await seedLetters(db);
    await db.$client.end();
    api = await startTestServer({ audioBaseUrl: "https://audio.test/data/" });
    silent = await startTestServer();
  }, 30_000);
  afterAll(async () => {
    await api.stop();
    await silent.stop();
  });

  const getSurah = async (server: TestServer, id: number) =>
    surahResponseSchema.parse(await (await fetch(`${server.url}/surahs/${id}`)).json());

  test("GET /surahs: 114 сур с джузами", async () => {
    const res = await fetch(`${api.url}/surahs`);
    const { surahs } = surahListResponseSchema.parse(await res.json());
    expect(surahs.map((s) => s.id)).toEqual(Array.from({ length: 114 }, (_, i) => i + 1));
    expect(surahs[1]).toMatchObject({ firstJuz: 1, lastJuz: 3, ayahCount: 286 });
  });

  test("GET /surahs/:id: слова, обе транскрипции, перевод, аудио с таймингами", async () => {
    const { surah, ayahs, translation, reciter } = await getSurah(api, 1);
    expect(surah).toMatchObject({ id: 1, bismillah: null });
    expect(ayahs).toHaveLength(7);
    const [first] = ayahs;
    expect(first?.words.map((w) => w.translitSimple).join(" ")).toBe(
      "bismi lləhi r-rahməni r-rahim",
    );
    expect(first?.audio?.url).toBe("https://audio.test/data/Husary_Muallim_128kbps/001001.mp3");
    expect(first?.audio?.timing).toHaveLength(4);
    expect(first?.translation?.text).toBeTruthy();
    expect(translation?.version).toBe("v1.0.4");
    expect(reciter?.name).toBeTruthy();
  });

  test("без AUDIO_BASE_URL аудио не отдаётся", async () => {
    const { ayahs, reciter } = await getSurah(silent, 1);
    expect(ayahs.every((ayah) => ayah.audio === null)).toBe(true);
    expect(reciter).toBeNull();
  });

  test("басмала: сура 2 её имеет, 1 и 9 нет", async () => {
    expect((await getSurah(api, 2)).surah.bismillah).toBeTruthy();
    expect((await getSurah(api, 9)).surah.bismillah).toBeNull();
  });

  test.each([
    ["surahs/115", 404, "NOT_FOUND"],
    ["surahs/abc", 400, "VALIDATION"],
    ["surahs/0", 400, "VALIDATION"],
    ["surahs/99999999", 404, "NOT_FOUND"],
    ["ayahs/6237/tafsir", 404, "NOT_FOUND"],
    ["ayahs/99999999999/tafsir", 404, "NOT_FOUND"],
    ["ayahs/abc/tafsir", 400, "VALIDATION"],
  ])("GET /%s даёт %i", async (path, status, code) => {
    const res = await fetch(`${api.url}/${path}`);
    expect(res.status).toBe(status);
    expect(errorResponseSchema.parse(await res.json()).error.code as string).toBe(code);
    expect(res.headers.get("cache-control")).toBeNull();
  });

  test("GET /ayahs/:id/tafsir: текст аята как в исходнике, с источником и версией", async () => {
    const file = parseTafsir(await readSourceBytes("azeri_mokhtasar.sqlite"));
    for (const id of [1, 262, 6236]) {
      const res = await fetch(`${api.url}/ayahs/${id}/tafsir`);
      const { text, source } = tafsirResponseSchema.parse(await res.json());
      expect(text).toBe(file[id - 1]?.text ?? "");
      expect(source).toMatchObject({
        name: "Tafsir Center for Quranic Studies",
        version: "v1.0.0",
      });
    }
  });

  test("тафсир не подменяет перевод суры", async () => {
    const { ayahs, translation } = await getSurah(api, 1);
    expect(ayahs).toHaveLength(7);
    expect(translation?.name).toBe("Əlixan Musayev");
  });

  test("GET /letters: 29 букв", async () => {
    const res = await fetch(`${api.url}/letters`);
    expect(letterListResponseSchema.parse(await res.json()).letters).toHaveLength(29);
  });

  test.each(["/surahs", "/surahs/1", "/ayahs/1/tafsir", "/letters"])(
    "%s кешируется и отвечает 304",
    async (path) => {
      const res = await fetch(api.url + path);
      expect(res.headers.get("cache-control")).toBe("public, max-age=3600");
      const etag = res.headers.get("etag") ?? "";
      expect(etag).not.toBe("");
      const again = await fetch(api.url + path, { headers: { "If-None-Match": etag } });
      expect(again.status).toBe(304);
    },
  );
});
