import { z } from "zod";

export const SURAH_COUNT = 114;
export const JUZ_COUNT = 30;

export const surahIdSchema = z.coerce.number().int().positive();

export const surahSchema = z.object({
  id: z.number(),
  nameAr: z.string(),
  nameAz: z.string(),
  ayahCount: z.number(),
  revelation: z.enum(["meccan", "medinan"]),
});
export type Surah = z.infer<typeof surahSchema>;

export const surahListResponseSchema = z.object({
  surahs: z.array(surahSchema.extend({ firstJuz: z.number(), lastJuz: z.number() })),
});
export type SurahListItem = z.infer<typeof surahListResponseSchema>["surahs"][number];

export const wordSchema = z.object({
  id: z.number(),
  position: z.number(),
  text: z.string(),
  leadingMark: z.string().nullable(),
  trailingMark: z.string().nullable(),
  translitFull: z.string(),
  translitSimple: z.string(),
});
export type Word = z.infer<typeof wordSchema>;

/** Позиция слова (с 1), начало и конец отрезка в миллисекундах. */
export const wordTimingSchema = z.tuple([z.number(), z.number(), z.number()]);
export type WordTiming = z.infer<typeof wordTimingSchema>;

export const ayahSchema = z.object({
  id: z.number(),
  number: z.number(),
  juz: z.number(),
  page: z.number(),
  translitReviewed: z.boolean(),
  words: z.array(wordSchema),
  translation: z.object({ text: z.string(), footnotes: z.string().nullable() }).nullable(),
  /** null, если адрес аудио не настроен. */
  audio: z.object({ url: z.string(), timing: z.array(wordTimingSchema).nullable() }).nullable(),
});
export type Ayah = z.infer<typeof ayahSchema>;

export const surahResponseSchema = z.object({
  surah: surahSchema.extend({ bismillah: z.string().nullable() }),
  ayahs: z.array(ayahSchema),
  translation: z
    .object({ name: z.string(), version: z.string(), sourceUrl: z.string() })
    .nullable(),
  reciter: z.object({ name: z.string() }).nullable(),
});
export type SurahResponse = z.infer<typeof surahResponseSchema>;

/** Источник приходит вместе с текстом: по условиям QuranEnc показывать их можно только рядом. */
export const tafsirResponseSchema = z.object({
  text: z.string(),
  source: z.object({ name: z.string(), version: z.string(), sourceUrl: z.string() }),
});
export type TafsirResponse = z.infer<typeof tafsirResponseSchema>;
