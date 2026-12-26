import { desc, eq } from "drizzle-orm";
import type { Db } from "../../db/client";
import { activityDays } from "../../db/schema";

export async function addActivityDay(db: Db, userId: string, day: string) {
  await db.insert(activityDays).values({ userId, day }).onConflictDoNothing();
}

export async function listActivityDays(db: Db, userId: string): Promise<string[]> {
  const rows = await db
    .select({ day: activityDays.day })
    .from(activityDays)
    .where(eq(activityDays.userId, userId))
    .orderBy(desc(activityDays.day));
  return rows.map((row) => row.day);
}
