"use client";

import { useCallback, useSyncExternalStore } from "react";
import { z } from "zod/mini";

const KEY = "oxu.reader";
const CHANGED = "oxu.reader.changed";

// Гость хранит настройки в браузере. На этапе 5 у ученика они переедут в user_settings.
const settingsSchema = z.object({
  translitMode: z.catch(z.enum(["full", "simple"]), "full"),
  translitVisibility: z.catch(z.enum(["always", "tap", "hidden"]), "always"),
  showTranslation: z.catch(z.boolean(), true),
  arabicSize: z.catch(z.number().check(z.gte(24), z.lte(48)), 32),
});
export type ReaderSettings = z.infer<typeof settingsSchema>;

const DEFAULTS = settingsSchema.parse({});
let cached: { raw: string | null; value: ReaderSettings } = { raw: null, value: DEFAULTS };

function read(): ReaderSettings {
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
    cached = { raw, value: result.success ? result.data : DEFAULTS };
  }
  return cached.value;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

export function useReaderSettings() {
  const settings = useSyncExternalStore(subscribe, read, () => DEFAULTS);
  const update = useCallback((patch: Partial<ReaderSettings>) => {
    const value = { ...read(), ...patch };
    const raw = JSON.stringify(value);
    try {
      localStorage.setItem(KEY, raw);
      cached = { raw, value };
    } catch {
      cached = { ...cached, value };
    }
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return [settings, update] as const;
}
