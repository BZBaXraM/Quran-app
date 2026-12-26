import type { AyahPlace } from "@oxu/shared";
import { eq } from "drizzle-orm";
import type { Db } from "../../db/client";
import { ayahs, readingPosition, surahs } from "../../db/schema";

export async function findPosition(db: Db, userId: string): Promise<AyahPlace | null> {
  const [place] = await db
    .select({
      ayahId: ayahs.id,
      surahId: ayahs.surahId,
      surahNameAz: surahs.nameAz,
      number: ayahs.number,
    })
    .from(readingPosition)
    .innerJoin(ayahs, eq(ayahs.id, readingPosition.ayahId))
    .innerJoin(surahs, eq(surahs.id, ayahs.surahId))
    .where(eq(readingPosition.userId, userId));
  return place ?? null;
}

export async function savePosition(db: Db, userId: string, ayahId: number) {
  const values = { ayahId, updatedAt: new Date() };
  await db
    .insert(readingPosition)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: readingPosition.userId, set: values });
}
