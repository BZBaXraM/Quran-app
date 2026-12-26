import {
  type DashboardResponse,
  DEFAULT_SETTINGS,
  type Settings,
  type TranslitOffer,
} from "@oxu/shared";
import type { Db } from "../../db/client";
import { getNextLesson, listPassedModules } from "../lessons/service";
import { getStreak } from "../progress/service";
import { getPosition } from "../reading/service";
import { countDue } from "../reviews/service";
import { findDeclinedOffer, saveDeclinedOffer } from "../settings/repo";
import { getSettings } from "../settings/service";

/**
 * После модуля 4 предлагаем показывать транскрипцию по нажатию, после модуля 8 убрать совсем
 * (раздел 6.3). От чего ученик отказался, того больше не предлагаем.
 */
export function chooseOffer(
  passed: string[],
  visibility: Settings["translitVisibility"],
  declined: TranslitOffer | null,
): TranslitOffer | null {
  if (passed.includes("sureler")) {
    return visibility === "hidden" || declined === "hidden" ? null : "hidden";
  }
  return passed.includes("sukun") && visibility === "always" && declined === null ? "tap" : null;
}

async function getTranslitOffer(db: Db, userId: string) {
  const [passed, settings, declined] = await Promise.all([
    listPassedModules(db, userId),
    getSettings(db, userId),
    findDeclinedOffer(db, userId),
  ]);
  return chooseOffer(passed, settings.translitVisibility, declined);
}

export const declineOffer = (db: Db, userId: string, offer: TranslitOffer) =>
  saveDeclinedOffer(db, userId, DEFAULT_SETTINGS, offer);

export async function getDashboard(db: Db, userId: string, now: Date): Promise<DashboardResponse> {
  const [nextLesson, dueCount, streak, { position }, translitOffer] = await Promise.all([
    getNextLesson(db, userId),
    countDue(db, userId, now),
    getStreak(db, userId, now),
    getPosition(db, userId),
    getTranslitOffer(db, userId),
  ]);
  return { nextLesson, dueCount, streak, position, translitOffer };
}
