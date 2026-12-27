import { SURAH_COUNT } from "@oxu/shared";
import { splitAyah, toSimple, transliterateAyah } from "@oxu/translit";
import type { Db } from "../../../db/client";
import {
  AYAH_COUNT,
  assert,
  checkTiming,
  parseMetadata,
  parseQuranEnc,
  parseTafsir,
  parseTanzil,
  placeOf,
  type SourceTiming,
  toSearchText,
} from "./parse";
import * as repo from "./repo";
import { readSource, readSourceBytes } from "./sources";
import { fixTafsir } from "./tafsir-fixes";

export const RECITER = { key: "husary_muallim", name: "Mahmud Xəlil əl-Husari (Muallim)" };
export const TRANSLATION_KEY = "azeri_musayev";
/** Версии внутри файла нет, она указана на странице тафсира. Менять вместе с файлом. */
export const TAFSIR = {
  key: "azeri_mokhtasar",
  name: "Tafsir Center for Quranic Studies",
  version: "v1.0.0",
  sourceUrl: "https://quranenc.com/az/browse/azeri_mokhtasar",
};
const RECITER_DIR = "Husary_Muallim_128kbps";

const joinWords = (
  rows: { leadingMark: string | null; text: string; trailingMark: string | null }[],
) =>
  rows
    .flatMap((w) => [w.leadingMark, w.text, w.trailingMark])
    .filter((part) => part !== null)
    .join(" ");

export async function importQuran(db: Db) {
  const source = parseTanzil(await readSource("quran-uthmani.xml"));
  const meta = parseMetadata(await readSource("quran-data.xml"));
  const namesAz: Record<string, string> = JSON.parse(await readSource("sura-names-az.json"));

  const surahRows = meta.surahs.map((surah) => {
    const nameAz = namesAz[surah.id];
    assert(nameAz, `Нет азербайджанского названия суры ${surah.id}`);
    const ayahs = source.filter((a) => a.surah === surah.id);
    assert(ayahs.length === surah.ayahCount, `Сура ${surah.id}: число аятов не сходится`);
    return { ...surah, nameAz, bismillah: ayahs[0]?.bismillah ?? null };
  });
  // Номера аятов и слов сквозные и зависят только от исходника:
  // на них ссылаются правки транскрипции и закладки.
  const ayahRows = source.map((ayah, i) => ({
    id: i + 1,
    surahId: ayah.surah,
    number: ayah.number,
    juz: placeOf(meta.juzs, ayah.surah, ayah.number),
    page: placeOf(meta.pages, ayah.surah, ayah.number),
    textUthmani: ayah.text,
    textSearch: toSearchText(ayah.text),
  }));
  const wordRows = ayahRows
    .flatMap((ayah) =>
      splitAyah(ayah.textUthmani).map((word, i) => ({ ayahId: ayah.id, position: i + 1, ...word })),
    )
    .map((word, i) => ({ id: i + 1, ...word }));

  await db.transaction(async (tx) => {
    await repo.upsertSurahs(tx, surahRows);
    await repo.upsertAyahs(tx, ayahRows);
    await repo.upsertWords(tx, wordRows);

    // Сверяем то, что лежит в базе, а не то, что собирались записать.
    const counts = await repo.countRows(tx);
    assert(counts.surahs === SURAH_COUNT, `В базе ${counts.surahs} сур`);
    assert(counts.ayahs === AYAH_COUNT, `В базе ${counts.ayahs} аятов`);
    assert(counts.words === wordRows.length, `В базе ${counts.words} слов из ${wordRows.length}`);
    const savedWords = Map.groupBy(await repo.listWords(tx), (word) => word.ayahId);
    const savedAyahs = await repo.listAyahTexts(tx);
    for (const [i, { text, surah, number }] of source.entries()) {
      const saved = savedAyahs[i];
      const joined = joinWords(savedWords.get(i + 1) ?? []);
      assert(
        saved?.text === text && joined === text,
        `${surah}:${number}: текст не равен исходнику`,
      );
    }
  });
  return { surahs: surahRows.length, ayahs: ayahRows.length, words: wordRows.length };
}

/** Добавляет сквозной номер аята. Порядок аятов обязан совпадать с Tanzil. */
async function withAyahIds<T extends { surah: number; number: number }>(ayahs: T[]) {
  const source = parseTanzil(await readSource("quran-uthmani.xml"));
  return ayahs.map(({ surah, number, ...rest }, i) => {
    const original = source[i];
    assert(
      original?.surah === surah && original.number === number,
      `QuranEnc: порядок аятов нарушен на ${surah}:${number}`,
    );
    return { ayahId: i + 1, ...rest };
  });
}

export async function importTranslation(db: Db) {
  const { version, sourceUrl, ayahs } = parseQuranEnc(await readSource("azeri_musayev.xml"));
  const rows = await withAyahIds(ayahs);
  const meta = { key: TRANSLATION_KEY, name: "Əlixan Musayev", version, sourceUrl };
  await db.transaction((tx) => repo.saveTranslation(tx, meta, rows));
  return { version, ayahs: rows.length };
}

/** Тафсир хранится как ещё один перевод: у него такие же ключ, версия и источник. */
export async function importTafsir(db: Db) {
  const source = parseTafsir(await readSourceBytes("azeri_mokhtasar.sqlite"));
  const rows = await withAyahIds(fixTafsir(source));
  await db.transaction((tx) => repo.saveTranslation(tx, TAFSIR, rows));
  return { version: TAFSIR.version, ayahs: rows.length };
}

export type TimingProblem = { ref: string; problem: string };

export async function importTimings(db: Db) {
  const source: SourceTiming[] = JSON.parse(
    await readSource("quran-align/Husary_Muallim_128kbps.json"),
  );
  const byRef = new Map(source.map((s) => [`${s.surah}:${s.ayah}`, s.segments]));
  const problems: TimingProblem[] = [];
  await db.transaction(async (tx) => {
    const ayahs = Map.groupBy(await repo.listWords(tx), (word) => word.ayahId);
    assert(ayahs.size === AYAH_COUNT, "Сначала импортируйте Коран: bun run data:import");
    const rows = [...ayahs].map(([ayahId, words]) => {
      const { surah, ayah } = words[0] as (typeof words)[number];
      const ref = `${surah}:${ayah}`;
      const { timing, problem } = checkTiming(byRef.get(ref) ?? [], words.length);
      if (problem) problems.push({ ref, problem });
      const file = [surah, ayah].map((n) => String(n).padStart(3, "0")).join("");
      return { ayahId, path: `${RECITER_DIR}/${file}.mp3`, timing };
    });
    await repo.saveAudio(tx, RECITER, rows);
  });
  return { ayahs: AYAH_COUNT, problems };
}

/** Пересчитывает транскрипцию всех слов. Правки администратора важнее алгоритма. */
export async function buildTranslit(db: Db) {
  return db.transaction(async (tx) => {
    const ayahs = Map.groupBy(await repo.listWords(tx), (word) => word.ayahId);
    assert(ayahs.size === AYAH_COUNT, "Сначала импортируйте Коран: bun run data:import");
    let overrides = 0;
    const rows = [...ayahs.values()].flatMap((words) => {
      const { surah, ayah } = words[0] as (typeof words)[number];
      const texts = words.map((word) => word.text);
      const result = transliterateAyah(texts, { surah, ayah, mode: "full" });
      return words.map((word, i) => {
        if (word.override !== null) overrides++;
        const full = word.override ?? result[i];
        assert(full, `${surah}:${ayah}:${word.position}: пустая транскрипция`);
        return { id: word.id, full, simple: toSimple(full) };
      });
    });
    await repo.updateTranslit(tx, rows);
    return { words: rows.length, overrides };
  });
}
