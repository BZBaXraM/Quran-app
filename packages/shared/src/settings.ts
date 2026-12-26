import { z } from "zod";

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const settingsSchema = z.object({
  translitMode: z.enum(["full", "simple"]),
  translitVisibility: z.enum(["always", "tap", "hidden"]),
  showTranslation: z.boolean(),
  arabicSize: z.number().int().min(24).max(48),
  theme: z.enum(["system", "light", "dark"]),
  timezone: z.string().max(64).refine(isTimeZone),
  newCardsPerDay: z.number().int().min(0).max(100),
});
export type Settings = z.infer<typeof settingsSchema>;

export const settingsPatchSchema = settingsSchema.partial().strict();
export type SettingsPatch = z.infer<typeof settingsPatchSchema>;
