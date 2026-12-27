import { and, asc, eq, max, min } from "drizzle-orm";
import type { Db } from "../../db/client";
import {
  ayahAudio,
  ayahs,
  ayahTranslations,
  reciters,
  surahs,
  translations,
  words,
} from "../../db/schema";

const surahColumns = {
  id: surahs.id,
  nameAr: surahs.nameAr,
  nameAz: surahs.nameAz,
  ayahCount: surahs.ayahCount,
  revelation: surahs.revelation,
};

export function listSurahs(db: Db) {
  return db
    .select({ ...surahColumns, firstJuz: min(ayahs.juz), lastJuz: max(ayahs.juz) })
    .from(surahs)
    .innerJoin(ayahs, eq(ayahs.surahId, surahs.id))
    .groupBy(surahs.id)
    .orderBy(asc(surahs.id));
}

export async function findSurah(db: Db, id: number) {
  const [surah] = await db
    .select({ ...surahColumns, bismillah: surahs.bismillah })
    .from(surahs)
    .where(eq(surahs.id, id));
  return surah;
}

export async function findTranslation(db: Db, key: string) {
  const [translation] = await db.select().from(translations).where(eq(translations.key, key));
  return translation;
}

export async function findReciter(db: Db, key: string) {
  const [reciter] = await db.select().from(reciters).where(eq(reciters.key, key));
  return reciter;
}

export function listAyahs(
  db: Db,
  surahId: number,
  { translationId, reciterId }: { translationId: number; reciterId: number },
) {
  return db
    .select({
      id: ayahs.id,
      number: ayahs.number,
      juz: ayahs.juz,
      page: ayahs.page,
      translitReviewed: ayahs.translitReviewed,
      translationText: ayahTranslations.text,
      footnotes: ayahTranslations.footnotes,
      audioPath: ayahAudio.path,
      timing: ayahAudio.timing,
    })
    .from(ayahs)
    .leftJoin(
      ayahTranslations,
      and(eq(ayahTranslations.ayahId, ayahs.id), eq(ayahTranslations.translationId, translationId)),
    )
    .leftJoin(ayahAudio, and(eq(ayahAudio.ayahId, ayahs.id), eq(ayahAudio.reciterId, reciterId)))
    .where(eq(ayahs.surahId, surahId))
    .orderBy(asc(ayahs.id));
}

export async function findAyahText(db: Db, ayahId: number, translationKey: string) {
  const [row] = await db
    .select({
      text: ayahTranslations.text,
      name: translations.name,
      version: translations.version,
      sourceUrl: translations.sourceUrl,
    })
    .from(ayahTranslations)
    .innerJoin(translations, eq(translations.id, ayahTranslations.translationId))
    .where(and(eq(ayahTranslations.ayahId, ayahId), eq(translations.key, translationKey)));
  return row;
}

export function listSurahWords(db: Db, surahId: number) {
  return db
    .select({
      ayahId: words.ayahId,
      id: words.id,
      position: words.position,
      text: words.text,
      leadingMark: words.leadingMark,
      trailingMark: words.trailingMark,
      translitFull: words.translitFull,
      translitSimple: words.translitSimple,
    })
    .from(words)
    .innerJoin(ayahs, eq(ayahs.id, words.ayahId))
    .where(eq(ayahs.surahId, surahId))
    .orderBy(asc(words.id));
}
