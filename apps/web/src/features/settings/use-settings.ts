"use client";

import type { Settings, SettingsPatch } from "@oxu/shared";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { sessionQuery, useSession } from "@/features/account/session";
import { request } from "@/lib/client";
import { useStoredSettings, writeSettings } from "./store";

const SAVE_DELAY_MS = 500;

const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: () => request<Settings>("GET", "/v1/settings"),
  staleTime: Number.POSITIVE_INFINITY,
});

// Ползунок размера шлёт десятки изменений подряд: копим их и сохраняем одним запросом.
let unsaved: SettingsPatch = {};
let timer: ReturnType<typeof setTimeout> | undefined;

export function useSettings() {
  const settings = useStoredSettings();
  const queryClient = useQueryClient();

  const save = useCallback(async () => {
    const body = unsaved;
    unsaved = {};
    try {
      if (!(await queryClient.ensureQueryData(sessionQuery))) return;
      const saved = await request<Settings>("PATCH", "/v1/settings", { body, keepalive: true });
      queryClient.setQueryData(settingsQuery.queryKey, { ...saved, ...unsaved });
    } catch {
      // На этом устройстве выбор остаётся, на сервер уйдёт со следующим изменением.
      unsaved = { ...body, ...unsaved };
    }
  }, [queryClient]);

  const update = useCallback(
    (patch: SettingsPatch) => {
      // Ответ, который уже в пути, вернул бы старое значение.
      void queryClient.cancelQueries({ queryKey: settingsQuery.queryKey });
      writeSettings(patch);
      unsaved = { ...unsaved, ...patch };
      clearTimeout(timer);
      timer = setTimeout(save, SAVE_DELAY_MS);
    },
    [queryClient, save],
  );
  return [settings, update] as const;
}

/** Приносит настройки ученика с сервера и применяет тему. */
export function SettingsSync() {
  const { theme } = useStoredSettings();
  const { data: session } = useSession();
  const { data } = useQuery({ ...settingsQuery, enabled: Boolean(session) });
  useEffect(() => {
    if (data) writeSettings(data);
  }, [data]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return null;
}
