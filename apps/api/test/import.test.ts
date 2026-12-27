import { Database } from "bun:sqlite";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { and, eq, sql } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { runMigrations } from "../src/db/migrate";
import { ayahAudio, ayahs, surahs, translitOverrides, words } from "../src/db/schema";
import { parseEnv } from "../src/env";
import {
  checkTiming,
  parseTafsir,
  parseTanzil,
  toSearchText,
} from "../src/modules/quran/import/parse";
import {
  buildTranslit,
  importQuran,
  importTafsir,
  importTimings,
  importTranslation,
} from "../src/modules/quran/import/service";
import { readSource, readSourceBytes } from "../src/modules/quran/import/sources";
import { fixTafsir } from "../src/modules/quran/import/tafsir-fixes";

const db = createDb(parseEnv(process.env).DATABASE_URL);

async function importAll() {
  await importQuran(db);
  await importTranslation(db);
  await importTafsir(db);
  const timings = await importTimings(db);
  await buildTranslit(db);
  return timings;
}

/** Число строк и отпечаток содержимого каждой таблицы. */
async function snapshot() {
  const tables = ["surahs", "ayahs", "words", "translations"];
  tables.push("ayah_translations", "reciters", "ayah_audio");
  const result: Record<string, unknown> = {};
  for (const table of tables) {
    const [row] = await db.execute(sql`
      select count(*)::int as rows, md5(string_agg(t::text, '|' order by t::text)) as hash
      from ${sql.identifier(table)} t`);
    result[table] = row;
  }
  return result;
}

async function findWord(surah: number, ayah: number, position: number) {
  const [word] = await db
    .select({ id: words.id, full: words.translitFull, simple: words.translitSimple })
    .from(words)
    .innerJoin(ayahs, eq(ayahs.id, words.ayahId))
    .where(and(eq(ayahs.surahId, surah), eq(ayahs.number, ayah), eq(words.position, position)));
  if (!word) throw new Error("Нет слова");
  return word;
}

describe("импорт", () => {
  let timings: Awaited<ReturnType<typeof importTimings>>;
  beforeAll(async () => {
    await runMigrations(db);
    await db.delete(translitOverrides);
    timings = await importAll();
  }, 30_000);
  afterAll(() => db.$client.end({ timeout: 5 }));

  test("в базе 114 сур, 6236 аятов, и у каждого аята есть перевод и тафсир", async () => {
    expect(await snapshot()).toMatchObject({
      surahs: { rows: 114 },
      ayahs: { rows: 6236 },
      translations: { rows: 2 },
      ayah_translations: { rows: 2 * 6236 },
      ayah_audio: { rows: 6236 },
    });
  });

  test("повторный импорт не меняет ни числа строк, ни содержимого", async () => {
    const before = await snapshot();
    await importAll();
    expect(await snapshot()).toEqual(before);
  }, 30_000);

  test("повторный импорт сохраняет отметку учителя", async () => {
    const reviewed = () =>
      db.select({ value: ayahs.translitReviewed }).from(ayahs).where(eq(ayahs.id, 1));
    await db.update(ayahs).set({ translitReviewed: true }).where(eq(ayahs.id, 1));
    try {
      await importQuran(db);
      expect(await reviewed()).toEqual([{ value: true }]);
    } finally {
      await db.update(ayahs).set({ translitReviewed: false }).where(eq(ayahs.id, 1));
    }
  }, 30_000);

  test("басмала отсутствует только у сур 1 и 9", async () => {
    const rows = await db.select({ id: surahs.id, bismillah: surahs.bismillah }).from(surahs);
    const without = rows.filter((row) => row.bismillah === null).map((row) => row.id);
    expect(without.sort((a, b) => a - b)).toEqual([1, 9]);
  });

  test("джуз и страница берутся по началу раздела", async () => {
    const place = (surah: number, number: number) =>
      db
        .select({ juz: ayahs.juz, page: ayahs.page })
        .from(ayahs)
        .where(and(eq(ayahs.surahId, surah), eq(ayahs.number, number)));
    expect(await place(2, 141)).toMatchObject([{ juz: 1 }]);
    expect(await place(2, 142)).toMatchObject([{ juz: 2 }]);
    expect(await place(114, 6)).toEqual([{ juz: 30, page: 604 }]);
  });

  test("правка администратора важнее алгоритма, simple строится из неё", async () => {
    const original = await findWord(1, 2, 4);
    const override = { wordId: original.id, translitFull: "ṣād" };
    await db.insert(translitOverrides).values(override);
    try {
      await buildTranslit(db);
      expect(await findWord(1, 2, 4)).toMatchObject({ full: "ṣād", simple: "sad" });
    } finally {
      await db.delete(translitOverrides);
      await buildTranslit(db);
    }
    expect(await findWord(1, 2, 4)).toEqual(original);
  }, 30_000);

  test("аят с негодными таймингами получает null, остальные размечены полностью", async () => {
    const rows = await db
      .select({
        surah: ayahs.surahId,
        number: ayahs.number,
        path: ayahAudio.path,
        timing: ayahAudio.timing,
        words: db.$count(words, eq(words.ayahId, ayahs.id)),
      })
      .from(ayahAudio)
      .innerJoin(ayahs, eq(ayahs.id, ayahAudio.ayahId))
      .orderBy(ayahs.id);
    const withoutTiming = rows
      .filter((r) => r.timing === null)
      .map((r) => `${r.surah}:${r.number}`);
    expect(withoutTiming).toEqual(timings.problems.map((p) => p.ref));
    expect(withoutTiming.length).toBeLessThan(100);
    for (const row of rows) if (row.timing) expect(row.timing).toHaveLength(Number(row.words));
    expect(rows[0]?.path).toBe("Husary_Muallim_128kbps/001001.mp3");
  });
});

describe("проверки исходников", () => {
  test("нет файла: сообщает, откуда скачать и куда положить", async () => {
    const dir = await mkdtemp(join(tmpdir(), "oxu-"));
    try {
      const url = pathToFileURL(`${dir}/`);
      await expect(readSource("quran-uthmani.xml", url)).rejects.toThrow(
        /data\/raw.*[\s\S]*tanzil\.net/,
      );
      await Bun.write(join(dir, "quran-uthmani.xml"), "<quran>");
      await expect(readSource("quran-uthmani.xml", url)).rejects.toThrow("SHA-256");
    } finally {
      await rm(dir, { recursive: true });
    }
  });

  test("неполный текст отклоняется", async () => {
    const xml = await readSource("quran-uthmani.xml");
    expect(() => parseTanzil(xml.replace(/<aya index="7"[^>]*>/, ""))).toThrow("6236");
  });

  test("тафсир: пропавший аят и новые сноски останавливают импорт", async () => {
    const file = await readSourceBytes("azeri_mokhtasar.sqlite");
    const edited = (query: string) => {
      const copy = Database.deserialize(file);
      copy.run(query);
      return copy.serialize();
    };
    expect(parseTafsir(file)).toHaveLength(6236);
    expect(() => parseTafsir(edited("delete from translations where id = 7"))).toThrow("6235");
    expect(() =>
      parseTafsir(edited("update translations set footnotes = 'x' where id = 7")),
    ).toThrow("1:7");
  });

  test("тафсир: исправлены только разрешённые опечатки", async () => {
    const source = parseTafsir(await readSourceBytes("azeri_mokhtasar.sqlite"));
    const fixed = fixTafsir(source);
    const changed = fixed.filter((ayah, i) => ayah.text !== source[i]?.text);
    expect(changed.map((a) => `${a.surah}:${a.number}`)).toEqual(["2:63", "4:163", "6:47"]);
    expect(changed[0]?.text).toContain("çəkindirmək");
    expect(changed[0]?.text).toContain("Uca Allahın");
    expect(changed[1]?.text).toStartWith("Ey Peyğəmbər!");
    expect(changed[2]?.text).toStartWith("Ey Peyğəmbər!");
    // Так будет, когда QuranEnc выпустит исправленный текст.
    expect(() => fixTafsir(fixed)).toThrow("уберите правку");
  });

  test("копия для поиска не содержит огласовок", async () => {
    const [first] = parseTanzil(await readSource("quran-uthmani.xml"));
    expect(toSearchText(first?.text ?? "")).toMatch(/^[\u0621-\u063A\u0641-\u064A ]+$/);
  });
});

describe("checkTiming", () => {
  test("переводит индексы в позиции слов с 1", () => {
    const segments: [number, number, number, number][] = [
      [0, 1, 0, 100],
      [1, 2, 110, 200],
    ];
    expect(checkTiming(segments, 2).timing).toEqual([
      [1, 0, 100],
      [2, 110, 200],
    ]);
  });

  test.each([
    ["другое число слов", [[0, 1, 0, 100]], 2],
    ["два слова в отрезке", [[0, 2, 0, 100]], 2],
    ["пропуск слова", [[1, 2, 0, 100]], 2],
    ["нулевая длина", [[0, 1, 100, 100]], 1],
    [
      "наложение",
      [
        [0, 1, 0, 100],
        [1, 2, 90, 200],
      ],
      2,
    ],
    ["пусто", [], 1],
  ] as [string, [number, number, number, number][], number][])("отклоняет: %s", (_, s, n) => {
    expect(checkTiming(s, n).timing).toBeNull();
  });
});
