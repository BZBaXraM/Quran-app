import {
  SURAH_COUNT,
  type SurahListItem,
  type SurahResponse,
  type TafsirResponse,
} from "@oxu/shared";
import type { Db } from "../../db/client";
import { ApiError } from "../../middleware/error";
import { AYAH_COUNT } from "./import/parse";
import { RECITER, TAFSIR, TRANSLATION_KEY } from "./import/service";
import * as repo from "./repo";

export async function getSurahs(db: Db): Promise<{ surahs: SurahListItem[] }> {
  const surahs = await repo.listSurahs(db);
  return {
    surahs: surahs.map((s) => ({ ...s, firstJuz: s.firstJuz ?? 0, lastJuz: s.lastJuz ?? 0 })),
  };
}

export async function getSurah(
  db: Db,
  id: number,
  audioBaseUrl: string | undefined,
): Promise<SurahResponse> {
  // Номер больше smallint вызвал бы ошибку базы, а не «не найдено».
  if (id > SURAH_COUNT) throw new ApiError(404, "NOT_FOUND", "Surah not found");
  const [surah, translation, reciter] = await Promise.all([
    repo.findSurah(db, id),
    repo.findTranslation(db, TRANSLATION_KEY),
    repo.findReciter(db, RECITER.key),
  ]);
  if (!surah) throw new ApiError(404, "NOT_FOUND", "Surah not found");

  const [ayahs, words] = await Promise.all([
    repo.listAyahs(db, id, {
      translationId: translation?.id ?? 0,
      reciterId: reciter?.id ?? 0,
    }),
    repo.listSurahWords(db, id),
  ]);
  const wordsByAyah = Map.groupBy(words, (word) => word.ayahId);
  const audioBase = audioBaseUrl?.replace(/\/+$/, "");

  return {
    surah,
    ayahs: ayahs.map(({ translationText, footnotes, audioPath, timing, ...ayah }) => ({
      ...ayah,
      words: (wordsByAyah.get(ayah.id) ?? []).map(({ ayahId: _, ...word }) => word),
      translation: translationText === null ? null : { text: translationText, footnotes },
      audio: audioBase && audioPath ? { url: `${audioBase}/${audioPath}`, timing } : null,
    })),
    translation: translation
      ? { name: translation.name, version: translation.version, sourceUrl: translation.sourceUrl }
      : null,
    reciter: reciter && audioBase ? { name: reciter.name } : null,
  };
}

export async function getTafsir(db: Db, ayahId: number): Promise<TafsirResponse> {
  assertAyahExists(ayahId);
  const row = await repo.findAyahText(db, ayahId, TAFSIR.key);
  if (!row) throw new ApiError(404, "NOT_FOUND", "Tafsir not found");
  const { text, ...source } = row;
  return { text, source };
}

/** Номера аятов сквозные, от 1 до 6236. */
export function assertAyahExists(ayahId: number) {
  if (ayahId > AYAH_COUNT) throw new ApiError(404, "NOT_FOUND", "Ayah not found");
}
