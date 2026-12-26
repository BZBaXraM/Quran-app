import type { LessonInput } from "@oxu/shared";
import { and, asc, eq, sql } from "drizzle-orm";
import type { Db, Tx } from "../../db/client";
import { audioAssets, ayahs, lessons, modules, translitOverrides, words } from "../../db/schema";

export function listLessons(db: Db) {
  return db
    .select({
      slug: lessons.slug,
      titleAz: lessons.titleAz,
      moduleTitleAz: modules.titleAz,
      isEdited: sql<boolean>`${lessons.editedAt} is not null`,
    })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .orderBy(asc(modules.position), asc(lessons.position));
}

export async function findLesson(db: Db, slug: string) {
  const { titleAz, intro, exercises, items } = lessons;
  const [lesson] = await db
    .select({ slug: lessons.slug, titleAz, intro, exercises, items })
    .from(lessons)
    .where(eq(lessons.slug, slug));
  return lesson;
}

export async function updateLesson(db: Db, slug: string, input: LessonInput, now: Date) {
  await db
    .update(lessons)
    .set({ ...input, editedAt: now })
    .where(eq(lessons.slug, slug));
}

export function listAudio(db: Db) {
  return db.select().from(audioAssets).orderBy(asc(audioAssets.key));
}

/** Возвращает путь прежнего файла, если он был. */
export function saveAudio(db: Db, key: string, path: string, now: Date) {
  return db.transaction(async (tx) => {
    const [old] = await tx
      .select({ path: audioAssets.path })
      .from(audioAssets)
      .where(eq(audioAssets.key, key))
      .for("update");
    await tx
      .insert(audioAssets)
      .values({ key, path, uploadedAt: now })
      .onConflictDoUpdate({ target: audioAssets.key, set: { path, uploadedAt: now } });
    return old?.path;
  });
}

const wordColumns = {
  wordId: words.id,
  ref: sql<string>`${ayahs.surahId} || ':' || ${ayahs.number} || ':' || ${words.position}`,
  text: words.text,
  note: translitOverrides.note,
};

export function listOverrides(db: Db) {
  return db
    .select({ ...wordColumns, translitFull: translitOverrides.translitFull })
    .from(translitOverrides)
    .innerJoin(words, eq(words.id, translitOverrides.wordId))
    .innerJoin(ayahs, eq(ayahs.id, words.ayahId))
    .orderBy(asc(words.id));
}

export async function findAyah(db: Db, surahId: number, number: number) {
  const [ayah] = await db
    .select({ id: ayahs.id, reviewed: ayahs.translitReviewed })
    .from(ayahs)
    .where(and(eq(ayahs.surahId, surahId), eq(ayahs.number, number)));
  return ayah;
}

export function listAyahWords(db: Db, ayahId: number) {
  return db
    .select({
      ...wordColumns,
      translitFull: words.translitFull,
      isOverridden: sql<boolean>`${translitOverrides.wordId} is not null`,
    })
    .from(words)
    .innerJoin(ayahs, eq(ayahs.id, words.ayahId))
    .leftJoin(translitOverrides, eq(translitOverrides.wordId, words.id))
    .where(eq(words.ayahId, ayahId))
    .orderBy(asc(words.id));
}

export async function findWordPlace(db: Db, wordId: number) {
  const [place] = await db
    .select({
      ayahId: ayahs.id,
      surah: ayahs.surahId,
      ayah: ayahs.number,
      position: words.position,
    })
    .from(words)
    .innerJoin(ayahs, eq(ayahs.id, words.ayahId))
    .where(eq(words.id, wordId));
  return place;
}

type Translit = { full: string; simple: string };

const setTranslit = (db: Tx, wordId: number, { full, simple }: Translit) =>
  db.update(words).set({ translitFull: full, translitSimple: simple }).where(eq(words.id, wordId));

export async function saveOverride(
  db: Db,
  override: typeof translitOverrides.$inferInsert,
  translit: Translit,
) {
  const { wordId, ...set } = override;
  await db.transaction(async (tx) => {
    await tx
      .insert(translitOverrides)
      .values(override)
      .onConflictDoUpdate({ target: translitOverrides.wordId, set });
    await setTranslit(tx, wordId, translit);
  });
}

export async function deleteOverride(db: Db, wordId: number, translit: Translit) {
  await db.transaction(async (tx) => {
    await tx.delete(translitOverrides).where(eq(translitOverrides.wordId, wordId));
    await setTranslit(tx, wordId, translit);
  });
}

/** Номер суры или undefined, если такого аята нет. */
export async function setReviewed(db: Db, ayahId: number, reviewed: boolean) {
  const [ayah] = await db
    .update(ayahs)
    .set({ translitReviewed: reviewed })
    .where(eq(ayahs.id, ayahId))
    .returning({ surahId: ayahs.surahId });
  return ayah?.surahId;
}
