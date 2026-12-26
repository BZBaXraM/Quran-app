import { z } from "zod";
import { lessonContentSchema } from "./course";

export const adminLessonListSchema = z.object({
  lessons: z.array(
    z.object({
      slug: z.string(),
      titleAz: z.string(),
      moduleTitleAz: z.string(),
      isEdited: z.boolean(),
    }),
  ),
});
export type AdminLessonList = z.infer<typeof adminLessonListSchema>;

export const adminLessonSchema = z.object({
  lesson: lessonContentSchema,
  /** Что стоит за ссылками урока: в самом уроке текста Корана нет. */
  words: z.array(z.object({ ref: z.string(), text: z.string(), translit: z.string() })),
});
export type AdminLesson = z.infer<typeof adminLessonSchema>;

export const lessonInputSchema = lessonContentSchema.omit({ slug: true });
export type LessonInput = z.infer<typeof lessonInputSchema>;

/** answer: верен не тот вариант или их несколько; ref: нет такого слова или буквы. */
export const lessonProblemSchema = z.enum(["answer", "duplicates", "pairs", "build", "ref"]);
export type LessonProblem = z.infer<typeof lessonProblemSchema>;

export const MAX_AUDIO_BYTES = 1024 * 1024;

export const adminAudioListSchema = z.object({
  assets: z.array(z.object({ key: z.string(), url: z.string() })),
});
export type AdminAudioList = z.infer<typeof adminAudioListSchema>;

/** Только знаки транскрипции. «e» нужна для имали (11:41), в алгоритме её нет. */
export const overrideSchema = z.object({
  translitFull: z
    .string()
    .trim()
    .normalize("NFC")
    .min(1)
    .max(100)
    .regex(/^(?:[abcdeəfğhḥiklmnqrsşṣtṭuvxyzẓẕḍāēīūʿʾ-]|\u0304|\u0331)+$/),
  note: z.string().trim().max(500).default(""),
});
export type OverrideInput = z.input<typeof overrideSchema>;

export const wordIdSchema = z.coerce.number().int().min(1).max(100_000);

const overrideRowSchema = z.object({
  wordId: z.number(),
  ref: z.string(),
  text: z.string(),
  translitFull: z.string(),
  note: z.string().nullable(),
});
export const adminOverrideListSchema = z.object({ overrides: z.array(overrideRowSchema) });
export type AdminOverrideList = z.infer<typeof adminOverrideListSchema>;

export const adminAyahSchema = z.object({
  id: z.number(),
  reviewed: z.boolean(),
  words: z.array(overrideRowSchema.extend({ isOverridden: z.boolean() })),
});
export type AdminAyah = z.infer<typeof adminAyahSchema>;

export const reviewedSchema = z.object({ reviewed: z.boolean() });

/** isPublished false: правка сохранена, но кеш страницы суры сбросить не удалось. */
export const savedResponseSchema = z.object({ isPublished: z.boolean() });
export type SavedResponse = z.infer<typeof savedResponseSchema>;

/** Запрос API к Next.js на сброс кеша. */
export const revalidateSchema = z.object({ tag: z.string().regex(/^surah-\d{1,3}$/) });
/** Для разработки, когда REVALIDATE_SECRET не задан. */
export const DEV_REVALIDATE_SECRET = "oxu-development-only-revalidate";
