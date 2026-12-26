import { DEFAULT_SETTINGS, type Settings, type SettingsPatch } from "@oxu/shared";
import type { Db } from "../../db/client";
import { findSettings, saveSettings } from "./repo";

export async function getSettings(db: Db, userId: string): Promise<Settings> {
  return (await findSettings(db, userId)) ?? DEFAULT_SETTINGS;
}

export async function updateSettings(db: Db, userId: string, patch: SettingsPatch) {
  await saveSettings(db, userId, DEFAULT_SETTINGS, patch);
  return getSettings(db, userId);
}
