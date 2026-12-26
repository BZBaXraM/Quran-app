import type { Settings, SettingsPatch, TranslitOffer } from "@oxu/shared";
import { eq } from "drizzle-orm";
import type { Db } from "../../db/client";
import { userSettings } from "../../db/schema";

export async function findSettings(db: Db, userId: string): Promise<Settings | undefined> {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  if (!row) return undefined;
  const { userId: _, declinedOffer: __, ...settings } = row;
  return settings;
}

export async function saveSettings(
  db: Db,
  userId: string,
  initial: Settings,
  patch: SettingsPatch,
) {
  const insert = db.insert(userSettings).values({ userId, ...initial, ...patch });
  if (Object.keys(patch).length === 0) await insert.onConflictDoNothing();
  else await insert.onConflictDoUpdate({ target: userSettings.userId, set: patch });
}

export async function findDeclinedOffer(db: Db, userId: string) {
  const [row] = await db
    .select({ declinedOffer: userSettings.declinedOffer })
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  return row?.declinedOffer ?? null;
}

export async function saveDeclinedOffer(
  db: Db,
  userId: string,
  initial: Settings,
  declinedOffer: TranslitOffer,
) {
  await db
    .insert(userSettings)
    .values({ userId, ...initial, declinedOffer })
    .onConflictDoUpdate({ target: userSettings.userId, set: { declinedOffer } });
}
