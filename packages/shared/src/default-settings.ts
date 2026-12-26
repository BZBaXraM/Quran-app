import type { Settings } from "./settings";

// Отдельный файл: браузер берёт только значения, без Zod.
export const DEFAULT_SETTINGS: Settings = {
  translitMode: "full",
  translitVisibility: "always",
  showTranslation: true,
  arabicSize: 32,
  theme: "system",
  timezone: "Asia/Baku",
  newCardsPerDay: 20,
};
