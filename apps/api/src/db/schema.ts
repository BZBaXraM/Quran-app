import type { Attempt, LessonContent, Settings, TranslitOffer, WordTiming } from "@oxu/shared";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { StoredCard } from "../modules/reviews/schedule";
import { user } from "./auth-schema";

export * from "./auth-schema";

export const surahs = pgTable("surahs", {
  id: smallint().primaryKey(),
  nameAr: text().notNull(),
  nameAz: text().notNull(),
  ayahCount: smallint().notNull(),
  revelation: text({ enum: ["meccan", "medinan"] }).notNull(),
  /** Строка над аятом 1. У сур 1 и 9 её нет, у 95 и 97 написание своё. */
  bismillah: text(),
});

export const ayahs = pgTable(
  "ayahs",
  {
    id: integer().primaryKey(),
    surahId: smallint()
      .notNull()
      .references(() => surahs.id),
    number: smallint().notNull(),
    juz: smallint().notNull(),
    page: smallint().notNull(),
    textUthmani: text().notNull(),
    textSearch: text().notNull(),
    translitReviewed: boolean().notNull().default(false),
  },
  (t) => [unique().on(t.surahId, t.number)],
);

export const words = pgTable(
  "words",
  {
    id: integer().primaryKey(),
    ayahId: integer()
      .notNull()
      .references(() => ayahs.id),
    position: smallint().notNull(),
    text: text().notNull(),
    leadingMark: text(),
    trailingMark: text(),
    translitFull: text().notNull().default(""),
    translitSimple: text().notNull().default(""),
  },
  (t) => [unique().on(t.ayahId, t.position)],
);

export const translitOverrides = pgTable(
  "translit_overrides",
  {
    wordId: integer()
      .primaryKey()
      .references(() => words.id),
    translitFull: text().notNull(),
    note: text(),
    authorId: text().references(() => user.id, { onDelete: "set null" }),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.authorId)],
);

export const translations = pgTable("translations", {
  id: serial().primaryKey(),
  key: text().notNull().unique(),
  name: text().notNull(),
  version: text().notNull(),
  sourceUrl: text().notNull(),
});

export const ayahTranslations = pgTable(
  "ayah_translations",
  {
    translationId: integer()
      .notNull()
      .references(() => translations.id),
    ayahId: integer()
      .notNull()
      .references(() => ayahs.id),
    text: text().notNull(),
    footnotes: text(),
  },
  (t) => [primaryKey({ columns: [t.translationId, t.ayahId] }), index().on(t.ayahId)],
);

export const reciters = pgTable("reciters", {
  id: serial().primaryKey(),
  key: text().notNull().unique(),
  name: text().notNull(),
});

export const ayahAudio = pgTable(
  "ayah_audio",
  {
    reciterId: integer()
      .notNull()
      .references(() => reciters.id),
    ayahId: integer()
      .notNull()
      .references(() => ayahs.id),
    path: text().notNull(),
    timing: jsonb().$type<WordTiming[]>(),
  },
  (t) => [primaryKey({ columns: [t.reciterId, t.ayahId] }), index().on(t.ayahId)],
);

export const letters = pgTable("letters", {
  id: smallint().primaryKey(),
  char: text().notNull(),
  nameAz: text().notNull(),
  translitFull: text().notNull(),
  translitSimple: text().notNull(),
  isSun: boolean().notNull(),
  isHeavy: boolean().notNull(),
  joinsLeft: boolean().notNull(),
  hintAz: text().notNull(),
});

/** Загруженное аудио букв и слогов. key: "letter:ba", "syllable:ba:fatha". */
export const audioAssets = pgTable("audio_assets", {
  key: text().primaryKey(),
  path: text().notNull(),
  uploadedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const modules = pgTable("modules", {
  id: serial().primaryKey(),
  slug: text().notNull().unique(),
  position: smallint().notNull(),
  titleAz: text().notNull(),
});

export const lessons = pgTable(
  "lessons",
  {
    id: serial().primaryKey(),
    moduleId: integer()
      .notNull()
      .references(() => modules.id),
    slug: text().notNull().unique(),
    position: smallint().notNull(),
    titleAz: text().notNull(),
    intro: jsonb().$type<LessonContent["intro"]>().notNull(),
    exercises: jsonb().$type<LessonContent["exercises"]>().notNull(),
    items: jsonb().$type<LessonContent["items"]>().notNull(),
    isPublished: boolean().notNull().default(true),
    /** Урок исправлен в админке: сид его содержание больше не меняет. */
    editedAt: timestamp({ withTimezone: true }),
  },
  (t) => [index().on(t.moduleId)],
);

const ownerId = () =>
  text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

export const userSettings = pgTable("user_settings", {
  userId: ownerId().primaryKey(),
  translitMode: text().$type<Settings["translitMode"]>().notNull(),
  translitVisibility: text().$type<Settings["translitVisibility"]>().notNull(),
  showTranslation: boolean().notNull(),
  arabicSize: smallint().notNull(),
  theme: text().$type<Settings["theme"]>().notNull(),
  timezone: text().notNull(),
  newCardsPerDay: smallint().notNull(),
  /** Последнее отклонённое предложение убрать транскрипцию. */
  declinedOffer: text().$type<TranslitOffer>(),
});

export const bookmarks = pgTable(
  "bookmarks",
  {
    userId: ownerId(),
    ayahId: integer()
      .notNull()
      .references(() => ayahs.id),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.ayahId] }), index().on(t.ayahId)],
);

export const readingPosition = pgTable(
  "reading_position",
  {
    userId: ownerId().primaryKey(),
    ayahId: integer()
      .notNull()
      .references(() => ayahs.id),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.ayahId)],
);

export const lessonAttempts = pgTable(
  "lesson_attempts",
  {
    /** Создаёт клиент: повторная отправка не создаёт вторую попытку. */
    id: uuid().primaryKey(),
    userId: ownerId(),
    lessonId: integer()
      .notNull()
      .references(() => lessons.id),
    answers: jsonb().$type<Attempt["answers"] | { placement: string }>().notNull(),
    score: smallint().notNull(),
    passed: boolean().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId, t.lessonId), index().on(t.lessonId)],
);

export const cards = pgTable(
  "cards",
  {
    id: uuid().primaryKey(),
    userId: ownerId(),
    /** letter:ba, syllable:ba:fatha или word:1:2:1. */
    itemKey: text().notNull(),
    fsrs: jsonb().$type<StoredCard>().notNull(),
    dueAt: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [unique().on(t.userId, t.itemKey), index().on(t.userId, t.dueAt)],
);

export const reviewLogs = pgTable(
  "review_logs",
  {
    /** Создаёт клиент: повторная отправка не засчитает оценку дважды. */
    id: uuid().primaryKey(),
    cardId: uuid()
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    rating: smallint().notNull(),
    reviewedAt: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [index().on(t.cardId)],
);

export const activityDays = pgTable(
  "activity_days",
  {
    userId: ownerId(),
    /** Дата по часовому поясу ученика в момент занятия. */
    day: date({ mode: "string" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);
