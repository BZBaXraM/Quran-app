import { expect, test } from "bun:test";
import { DEFAULT_SETTINGS, type Settings } from "@oxu/shared";
import { cleanSettings } from "./store";

test("годные настройки не меняются", () => {
  const saved: Settings = {
    translitMode: "simple",
    translitVisibility: "tap",
    showTranslation: false,
    arabicSize: 40,
    theme: "dark",
    timezone: "America/New_York",
    newCardsPerDay: 0,
  };
  expect(cleanSettings(saved)).toEqual(saved);
});

test.each([
  null,
  "text",
  [[]],
  {},
  {
    translitMode: "x",
    translitVisibility: 1,
    showTranslation: "yes",
    arabicSize: 400,
    theme: null,
    timezone: 4,
    newCardsPerDay: "5",
  },
])("негодная запись %p заменяется значениями по умолчанию", (saved) => {
  expect(cleanSettings(saved)).toEqual(DEFAULT_SETTINGS);
});
