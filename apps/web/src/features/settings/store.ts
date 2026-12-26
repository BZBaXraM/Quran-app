"use client";

import { DEFAULT_SETTINGS, type Settings, type SettingsPatch } from "@oxu/shared";
import { useSyncExternalStore } from "react";

const KEY = "oxu.reader"; // этот же ключ читает скрипт темы в app/layout.tsx
const CHANGED = "oxu.reader.changed";

// У гостя настройки живут только здесь. У ученика это копия user_settings: с ней страница сразу
// показывается как надо, не дожидаясь ответа сервера.

/**
 * Берёт из сохранённого только годные значения, остальное по умолчанию: запись могла остаться от
 * старой версии. Без Zod, иначе страница чтения тяжелее на 20 КБ. Сервер проверяет сам.
 */
export function cleanSettings(saved: unknown): Settings {
  const from = (typeof saved === "object" && saved !== null ? saved : {}) as Partial<Settings>;
  const D = DEFAULT_SETTINGS;
  const oneOf = <T>(value: T | undefined, allowed: T[], fallback: T): T =>
    value !== undefined && allowed.includes(value) ? value : fallback;
  const { arabicSize, showTranslation, timezone, newCardsPerDay } = from;
  const isSize = typeof arabicSize === "number" && arabicSize >= 24 && arabicSize <= 48;
  return {
    translitMode: oneOf(from.translitMode, ["full", "simple"], D.translitMode),
    translitVisibility: oneOf(
      from.translitVisibility,
      ["always", "tap", "hidden"],
      D.translitVisibility,
    ),
    theme: oneOf(from.theme, ["system", "light", "dark"], D.theme),
    showTranslation: typeof showTranslation === "boolean" ? showTranslation : D.showTranslation,
    arabicSize: isSize ? arabicSize : D.arabicSize,
    timezone: typeof timezone === "string" ? timezone : D.timezone,
    newCardsPerDay: typeof newCardsPerDay === "number" ? newCardsPerDay : D.newCardsPerDay,
  };
}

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
    cached = { raw, value: cleanSettings(parsed) };
  }
  return cached.value;
}

export function writeSettings(patch: SettingsPatch) {
  const value = cleanSettings({ ...readSettings(), ...patch });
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
