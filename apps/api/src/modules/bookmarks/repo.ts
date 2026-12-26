import type { AyahPlace } from "@oxu/shared";
import { and, asc, eq } from "drizzle-orm";
import type { Db } from "../../db/client";
import { ayahs, bookmarks, surahs } from "../../db/schema";

export function listBookmarks(db: Db, userId: string): Promise<AyahPlace[]> {
  return db
    .select({
      ayahId: ayahs.id,
      surahId: ayahs.surahId,
      surahNameAz: surahs.nameAz,
      number: ayahs.number,
    })
    .from(bookmarks)
    .innerJoin(ayahs, eq(ayahs.id, bookmarks.ayahId))
    .innerJoin(surahs, eq(surahs.id, ayahs.surahId))
    .where(eq(bookmarks.userId, userId))
    .orderBy(asc(ayahs.id));
}

export async function addBookmark(db: Db, userId: string, ayahId: number) {
  await db.insert(bookmarks).values({ userId, ayahId }).onConflictDoNothing();
}

export async function removeBookmark(db: Db, userId: string, ayahId: number) {
  await db.delete(bookmarks).where(and(eq(bookmarks.userId, userId), eq(bookmarks.ayahId, ayahId)));
}
