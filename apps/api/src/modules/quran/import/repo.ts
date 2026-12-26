import { asc, count, eq, getTableColumns, type SQL, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { Tx } from "../../../db/client";
import {
  ayahAudio,
  ayahs,
  ayahTranslations,
  reciters,
  surahs,
  translations,
  translitOverrides,
  words,
} from "../../../db/schema";

const CHUNK = 5000; // у PostgreSQL не больше 65535 параметров в запросе

function* chunks<T>(rows: T[]) {
  for (let i = 0; i < rows.length; i += CHUNK) yield rows.slice(i, i + CHUNK);
}

/** SET для ON CONFLICT: перечисленные колонки берут новые значения, остальные не меняются. */
function excluded<T extends PgTable>(table: T, keys: (keyof T["_"]["columns"] & string)[]) {
  const columns = getTableColumns(table);
  const snakeCase = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
  return Object.fromEntries(
    keys.map((key) => [key, sql`excluded.${sql.identifier(snakeCase(columns[key]?.name ?? key))}`]),
  ) as Record<string, SQL>;
}

export async function upsertSurahs(tx: Tx, rows: (typeof surahs.$inferInsert)[]) {
  await tx
    .insert(surahs)
    .values(rows)
    .onConflictDoUpdate({
      target: surahs.id,
      set: excluded(surahs, ["nameAr", "nameAz", "ayahCount", "revelation", "bismillah"]),
    });
}

/** translit_reviewed не трогаем: это отметка учителя. */
export async function upsertAyahs(tx: Tx, rows: (typeof ayahs.$inferInsert)[]) {
  for (const chunk of chunks(rows)) {
    await tx
      .insert(ayahs)
      .values(chunk)
      .onConflictDoUpdate({
        target: ayahs.id,
        set: excluded(ayahs, ["surahId", "number", "juz", "page", "textUthmani", "textSearch"]),
      });
  }
}

export async function upsertWords(tx: Tx, rows: (typeof words.$inferInsert)[]) {
  for (const chunk of chunks(rows)) {
    await tx
      .insert(words)
      .values(chunk)
      .onConflictDoUpdate({
        target: words.id,
        set: excluded(words, ["ayahId", "position", "text", "leadingMark", "trailingMark"]),
      });
  }
}

export async function saveTranslation(
  tx: Tx,
  meta: typeof translations.$inferInsert,
  rows: Omit<typeof ayahTranslations.$inferInsert, "translationId">[],
) {
  const [saved] = await tx
    .insert(translations)
    .values(meta)
    .onConflictDoUpdate({
      target: translations.key,
      set: excluded(translations, ["name", "version", "sourceUrl"]),
    })
    .returning({ id: translations.id });
  if (!saved) throw new Error("Перевод не сохранён");
  for (const chunk of chunks(rows)) {
    await tx
      .insert(ayahTranslations)
      .values(chunk.map((row) => ({ ...row, translationId: saved.id })))
      .onConflictDoUpdate({
        target: [ayahTranslations.translationId, ayahTranslations.ayahId],
        set: excluded(ayahTranslations, ["text", "footnotes"]),
      });
  }
}

export async function saveAudio(
  tx: Tx,
  reciter: typeof reciters.$inferInsert,
  rows: Omit<typeof ayahAudio.$inferInsert, "reciterId">[],
) {
  const [saved] = await tx
    .insert(reciters)
    .values(reciter)
    .onConflictDoUpdate({ target: reciters.key, set: excluded(reciters, ["name"]) })
    .returning({ id: reciters.id });
  if (!saved) throw new Error("Чтец не сохранён");
  for (const chunk of chunks(rows)) {
    await tx
      .insert(ayahAudio)
      .values(chunk.map((row) => ({ ...row, reciterId: saved.id })))
      .onConflictDoUpdate({
        target: [ayahAudio.reciterId, ayahAudio.ayahId],
        set: excluded(ayahAudio, ["path", "timing"]),
      });
  }
}

/** Все слова по порядку вместе с правками администратора. */
export async function listWords(tx: Tx) {
  return tx
    .select({
      id: words.id,
      ayahId: words.ayahId,
      surah: ayahs.surahId,
      ayah: ayahs.number,
      position: words.position,
      text: words.text,
      leadingMark: words.leadingMark,
      trailingMark: words.trailingMark,
      override: translitOverrides.translitFull,
    })
    .from(words)
    .innerJoin(ayahs, eq(ayahs.id, words.ayahId))
    .leftJoin(translitOverrides, eq(translitOverrides.wordId, words.id))
    .orderBy(asc(words.id));
}

export async function listAyahTexts(tx: Tx) {
  return tx.select({ id: ayahs.id, text: ayahs.textUthmani }).from(ayahs).orderBy(asc(ayahs.id));
}

export async function updateTranslit(tx: Tx, rows: { id: number; full: string; simple: string }[]) {
  for (const chunk of chunks(rows)) {
    await tx.execute(sql`
      update ${words}
      set translit_full = v.f, translit_simple = v.s
      from jsonb_to_recordset(${JSON.stringify(chunk.map((r) => ({ id: r.id, f: r.full, s: r.simple })))}::text::jsonb)
        as v(id int, f text, s text)
      where ${words.id} = v.id and (${words.translitFull} <> v.f or ${words.translitSimple} <> v.s)`);
  }
}

export async function countRows(tx: Tx) {
  const tables = {
    surahs,
    ayahs,
    words,
    translations,
    ayahTranslations,
    reciters,
    ayahAudio,
  };
  const result: Record<string, number> = {};
  for (const [name, table] of Object.entries(tables)) {
    const [row] = await tx.select({ value: count() }).from(table);
    result[name] = row?.value ?? 0;
  }
  return result;
}
