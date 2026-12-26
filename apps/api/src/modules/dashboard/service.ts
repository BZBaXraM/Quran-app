import type { DashboardResponse } from "@oxu/shared";
import type { Db } from "../../db/client";
import { getNextLesson } from "../lessons/service";
import { getStreak } from "../progress/service";
import { getPosition } from "../reading/service";
import { countDue } from "../reviews/service";

export async function getDashboard(db: Db, userId: string, now: Date): Promise<DashboardResponse> {
  const [nextLesson, dueCount, streak, { position }] = await Promise.all([
    getNextLesson(db, userId),
    countDue(db, userId, now),
    getStreak(db, userId, now),
    getPosition(db, userId),
  ]);
  return { nextLesson, dueCount, streak, position };
}
