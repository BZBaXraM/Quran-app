"use client";

import { DEFAULT_SETTINGS, type Settings, type SettingsPatch } from "@oxu/shared";
import { useSyncExternalStore } from "react";
import { z } from "zod/mini";

const KEY = "oxu.reader"; // этот же ключ читает скрипт темы в app/layout.tsx
const CHANGED = "oxu.reader.changed";

// У гостя настройки живут только здесь. У ученика это копия user_settings: с ней страница сразу
// показывается как надо, не дожидаясь ответа сервера.
const D = DEFAULT_SETTINGS;
const settingsSchema = z.object({
  translitMode: z.catch(z.enum(["full", "simple"]), D.translitMode),
  translitVisibility: z.catch(z.enum(["always", "tap", "hidden"]), D.translitVisibility),
  showTranslation: z.catch(z.boolean(), D.showTranslation),
  arabicSize: z.catch(z.number().check(z.gte(24), z.lte(48)), D.arabicSize),
  theme: z.catch(z.enum(["system", "light", "dark"]), D.theme),
  timezone: z.catch(z.string(), D.timezone),
  newCardsPerDay: z.catch(z.number(), D.newCardsPerDay),
});

let cached: { raw: string | null; value: Settings } = { raw: null, value: DEFAULT_SETTINGS };

export function readSettings(): Settings {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return cached.value; // хранилище запрещено: настройки живут до перезагрузки
  }
  if (raw !== cached.raw) {
    let parsed: unknown = {};
    try {
      parsed = JSON.parse(raw ?? "{}");
    } catch {}
    const result = settingsSchema.safeParse(parsed);
    cached = { raw, value: result.success ? result.data : DEFAULT_SETTINGS };
  }
  return cached.value;
}

export function writeSettings(patch: SettingsPatch) {
  const value = settingsSchema.parse({ ...readSettings(), ...patch });
  const raw = JSON.stringify(value);
  try {
    localStorage.setItem(KEY, raw);
    cached = { raw, value };
  } catch {
    cached = { ...cached, value };
  }
  window.dispatchEvent(new Event(CHANGED));
}

export const resetSettings = () => writeSettings(DEFAULT_SETTINGS);

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

export const useStoredSettings = () =>
  useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
