import type { LessonContent } from "@oxu/shared";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "../../db/client";
import {
  audioAssets,
  ayahAudio,
  ayahs,
  lessonAttempts,
  lessons,
  modules,
  reciters,
  words,
} from "../../db/schema";

/** Опубликованные уроки по порядку курса. */
export function listLessons(db: Db) {
  return db
    .select({
      id: lessons.id,
      slug: lessons.slug,
      titleAz: lessons.titleAz,
      moduleSlug: modules.slug,
      moduleTitleAz: modules.titleAz,
    })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .where(eq(lessons.isPublished, true))
    .orderBy(asc(modules.position), asc(lessons.position));
}

export async function listPassedLessonIds(db: Db, userId: string): Promise<number[]> {
  const rows = await db
    .selectDistinct({ id: lessonAttempts.lessonId })
    .from(lessonAttempts)
    .where(and(eq(lessonAttempts.userId, userId), eq(lessonAttempts.passed, true)));
  return rows.map((row) => row.id);
}

export async function findContent(db: Db, lessonId: number) {
  const [lesson] = await db
    .select({ intro: lessons.intro, exercises: lessons.exercises, items: lessons.items })
    .from(lessons)
    .where(eq(lessons.id, lessonId));
  return lesson;
}

export async function listModuleExercises(db: Db, lessonIds: number[]) {
  const rows = await db
    .select({ exercises: lessons.exercises })
    .from(lessons)
    .where(inArray(lessons.id, lessonIds))
    .orderBy(asc(lessons.position));
  return rows.flatMap((row) => row.exercises);
}

/** Слова по ссылкам "сура:аят:слово" вместе с записью аята. */
export function findWords(db: Db, refs: string[], reciterKey: string) {
  const ref = sql<string>`${ayahs.surahId} || ':' || ${ayahs.number} || ':' || ${words.position}`;
  const ayahKeys = [...new Set(refs.map((r) => r.split(":").slice(0, 2).join(":")))];
  if (ayahKeys.length === 0) return [];
  const pairs = ayahKeys.map((key) => {
    const [surah, ayah] = key.split(":").map(Number);
    return sql`(${surah}::int, ${ayah}::int)`;
  });
  return db
    .select({
      ref,
      position: words.position,
      text: words.text,
      leadingMark: words.leadingMark,
      trailingMark: words.trailingMark,
      translit: words.translitFull,
      audioPath: ayahAudio.path,
      timing: ayahAudio.timing,
    })
    .from(words)
    .innerJoin(ayahs, eq(ayahs.id, words.ayahId))
    .leftJoin(reciters, eq(reciters.key, reciterKey))
    .leftJoin(ayahAudio, and(eq(ayahAudio.ayahId, ayahs.id), eq(ayahAudio.reciterId, reciters.id)))
    .where(sql`(${ayahs.surahId}, ${ayahs.number}) in (${sql.join(pairs, sql`, `)})`);
}

export async function findAudioPaths(db: Db, keys: string[]): Promise<Map<string, string>> {
  if (keys.length === 0) return new Map();
  const rows = await db.select().from(audioAssets).where(inArray(audioAssets.key, keys));
  return new Map(rows.map((row) => [row.key, row.path]));
}

type NewAttempt = typeof lessonAttempts.$inferInsert;

/** Сохраняет попытку или возвращает уже сохранённую с этим id у этого же ученика и урока. */
export async function saveAttempt(db: Db, attempt: NewAttempt) {
  await db.insert(lessonAttempts).values(attempt).onConflictDoNothing();
  const [saved] = await db
    .select({ score: lessonAttempts.score, passed: lessonAttempts.passed })
    .from(lessonAttempts)
    .where(
      and(
        eq(lessonAttempts.id, attempt.id),
        eq(lessonAttempts.userId, attempt.userId),
        eq(lessonAttempts.lessonId, attempt.lessonId),
      ),
    );
  return saved;
}

export async function saveAttempts(db: Db, attempts: NewAttempt[]) {
  if (attempts.length > 0) await db.insert(lessonAttempts).values(attempts);
}

type ModuleRow = { slug: string; position: number; titleAz: string; lessons: LessonContent[] };

export async function saveModules(db: Db, rows: ModuleRow[]) {
  await db.transaction(async (tx) => {
    for (const { lessons: moduleLessons, slug, ...values } of rows) {
      const [saved] = await tx
        .insert(modules)
        .values({ slug, ...values })
        .onConflictDoUpdate({ target: modules.slug, set: values })
        .returning({ id: modules.id });
      if (!saved) throw new Error(`Модуль ${slug} не сохранён`);
      for (const [i, { slug: lessonSlug, ...content }] of moduleLessons.entries()) {
        const place = { moduleId: saved.id, position: i + 1 };
        await tx
          .insert(lessons)
          .values({ slug: lessonSlug, ...content, ...place })
          .onConflictDoUpdate({
            target: lessons.slug,
            set: content,
            setWhere: isNull(lessons.editedAt),
          });
        await tx.update(lessons).set(place).where(eq(lessons.slug, lessonSlug));
      }
    }
  });
}
