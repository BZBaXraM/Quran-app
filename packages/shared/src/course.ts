import { z } from "zod";
import { RULES } from "./tajweed";

/** Слово "сура:аят:слово" или несколько слов подряд "сура:аят:от-до". */
export const wordRefSchema = z.string().regex(/^\d{1,3}:\d{1,3}:\d{1,3}(-\d{1,3})?$/);

/** Буква или слог текстом, слово Корана только ссылкой "сура:аят:слово". */
export const arabicRefSchema = z.union([
  z.object({ text: z.string().min(1) }).strict(),
  z.object({ word: wordRefSchema }).strict(),
]);
export type ArabicRef = z.infer<typeof arabicRefSchema>;

const index = z.number().int().min(0);

/**
 * Упражнение в файле урока. Там, где по типу стоит транскрипция (options, prompt), вместо неё
 * можно указать ссылку на слово: транскрипцию слов Корана в файлы не пишем.
 */
export const exerciseSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("listen_choose"),
    audioKey: z.string(),
    options: z.array(arabicRefSchema).min(2),
    answer: index,
  }),
  z.object({
    type: z.literal("see_choose_translit"),
    prompt: arabicRefSchema,
    options: z.array(z.string()).min(2),
    answer: index,
  }),
  z.object({
    type: z.literal("translit_choose_arabic"),
    prompt: z.string(),
    options: z.array(arabicRefSchema).min(2),
    answer: index,
  }),
  z.object({
    type: z.literal("match_forms"),
    pairs: z.array(z.object({ isolated: z.string(), form: z.string() })).min(2),
  }),
  z.object({
    type: z.literal("build_word"),
    target: arabicRefSchema,
    tiles: z.array(z.string()).min(2),
    answer: z.array(index).min(2),
  }),
  /** Какое правило таджвида есть в этих словах. Ответ сверяется со знаками в самом тексте. */
  z.object({
    type: z.literal("choose_rule"),
    prompt: z.object({ word: wordRefSchema }).strict(),
    options: z.array(z.enum(RULES)).min(2),
    answer: index,
  }),
  z.object({ type: z.literal("read_aloud"), prompt: arabicRefSchema }),
]);
export type Exercise = z.infer<typeof exerciseSchema>;

const introCardSchema = z.object({
  title: z.string(),
  text: z.string(),
  examples: z.array(arabicRefSchema).default([]),
});

export const lessonContentSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  titleAz: z.string(),
  intro: z.array(introCardSchema).min(1).max(4),
  exercises: z.array(exerciseSchema).min(8).max(12),
  /** Будущие карточки повторения: letter:ba, syllable:ba:fatha, word:1:2:1. */
  items: z.array(z.string()),
});
export type LessonContent = z.infer<typeof lessonContentSchema>;

export const moduleFileSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  position: z.number().int().min(1),
  titleAz: z.string(),
  lessons: z.array(lessonContentSchema).min(1),
});

// Ответы API: ссылки уже превращены в текст, транскрипцию и отрезок записи.

const clipSchema = z.object({
  url: z.string(),
  startMs: z.number().optional(),
  endMs: z.number().optional(),
});
export type Clip = z.infer<typeof clipSchema>;

export const arabicViewSchema = z.object({
  text: z.string(),
  translit: z.string(),
  audio: clipSchema.nullable(),
});
export type ArabicView = z.infer<typeof arabicViewSchema>;

const seeSchema = z.object({
  type: z.literal("see_choose_translit"),
  prompt: arabicViewSchema,
  options: z.array(z.string()),
});
const chooseSchema = z.object({
  type: z.literal("translit_choose_arabic"),
  prompt: z.string(),
  options: z.array(arabicViewSchema),
});
const ruleSchema = z.object({
  type: z.literal("choose_rule"),
  prompt: arabicViewSchema,
  options: z.array(z.enum(RULES)),
});

const exerciseViewSchema = z.discriminatedUnion("type", [
  seeSchema.extend({ answer: index }),
  chooseSchema.extend({ answer: index }),
  ruleSchema.extend({ answer: index }),
  z.object({
    type: z.literal("listen_choose"),
    audio: clipSchema,
    options: z.array(arabicViewSchema),
    answer: index,
  }),
  z.object({
    type: z.literal("match_forms"),
    pairs: z.array(z.object({ isolated: z.string(), form: z.string() })),
  }),
  z.object({
    type: z.literal("build_word"),
    target: arabicViewSchema,
    tiles: z.array(z.string()),
    answer: z.array(index),
  }),
  z.object({ type: z.literal("read_aloud"), prompt: arabicViewSchema }),
]);
export type ExerciseView = z.infer<typeof exerciseViewSchema>;

export const lessonResponseSchema = z.object({
  slug: z.string(),
  titleAz: z.string(),
  intro: z.array(introCardSchema.extend({ examples: z.array(arabicViewSchema) })),
  /** key: номер упражнения в уроке, под ним отправляется ответ. */
  exercises: z.array(z.object({ key: z.string(), exercise: exerciseViewSchema })),
});
export type LessonResponse = z.infer<typeof lessonResponseSchema>;

const lessonStatusSchema = z.enum(["locked", "available", "passed"]);
export type LessonStatus = z.infer<typeof lessonStatusSchema>;

export const courseResponseSchema = z.object({
  modules: z.array(
    z.object({
      slug: z.string(),
      titleAz: z.string(),
      status: lessonStatusSchema,
      lessons: z.array(
        z.object({ slug: z.string(), titleAz: z.string(), status: lessonStatusSchema }),
      ),
    }),
  ),
});
export type CourseResponse = z.infer<typeof courseResponseSchema>;

const answerSchema = z.union([index, z.array(index).max(20), z.boolean()]);
export type Answer = z.infer<typeof answerSchema>;

/** Ответы с первой попытки. Лишние поля, в том числе присланный балл, отбрасываются. */
export const attemptSchema = z.object({
  id: z.uuid(),
  answers: z.record(z.string().max(3), answerSchema),
});
export type Attempt = z.infer<typeof attemptSchema>;

export const attemptResponseSchema = z.object({
  score: z.number(),
  passed: z.boolean(),
  nextLesson: z.object({ slug: z.string(), titleAz: z.string() }).nullable(),
});
export type AttemptResponse = z.infer<typeof attemptResponseSchema>;

export const placementIdSchema = z.uuid();

/** Правильных ответов здесь нет: тест открывает целый модуль. */
export const placementResponseSchema = z.object({
  titleAz: z.string(),
  questions: z.array(
    z.object({
      key: z.string(),
      exercise: z.discriminatedUnion("type", [seeSchema, chooseSchema, ruleSchema]),
    }),
  ),
});
export type PlacementResponse = z.infer<typeof placementResponseSchema>;
export type PlacementQuestion = PlacementResponse["questions"][number]["exercise"];
