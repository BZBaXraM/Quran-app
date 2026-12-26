import type { Db } from "../../db/client";
import { getSettings } from "../settings/service";
import { localDay, streakOf } from "./days";
import * as repo from "./repo";

/** Отмечает сегодняшний день занятием: законченный урок, тест или повторение карточки. */
export async function recordActivity(db: Db, userId: string, now: Date) {
  const { timezone } = await getSettings(db, userId);
  await repo.addActivityDay(db, userId, localDay(now, timezone));
}

export async function getStreak(db: Db, userId: string, now: Date) {
  const { timezone } = await getSettings(db, userId);
  return streakOf(await repo.listActivityDays(db, userId), localDay(now, timezone));
}
