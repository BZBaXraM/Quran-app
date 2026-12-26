import { useQueryClient } from "@tanstack/react-query";
import { type RefObject, useLayoutEffect, useRef } from "react";
import { useSession } from "@/features/account/session";
import { request } from "@/lib/client";
import { positionQuery } from "./position";

const SAVE_EVERY_MS = 5000;

/** Верхний аят, который ещё виден на экране. */
function currentAyah(root: HTMLElement): number | undefined {
  for (const ayah of root.querySelectorAll("[data-ayah]")) {
    if (ayah.getBoundingClientRect().bottom > 80) return Number(ayah.getAttribute("data-ayah"));
  }
}

/**
 * Запоминает место чтения не чаще раза в 5 секунд, а при уходе со страницы сразу.
 * Просто открытая страница место не меняет: нужна прокрутка или нажатие.
 */
export function useReadingPosition(root: RefObject<HTMLElement | null>, firstAyahId: number) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const isSignedIn = Boolean(session);
  // Прокрутить могли раньше, чем загрузился скрипт или пришёл ответ о входе: это тоже чтение.
  const wasActive = useRef(false);

  // Layout: при уходе со страницы очистка должна успеть, пока аяты ещё в документе.
  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let saved: number | undefined;

    const save = () => {
      clearTimeout(timer);
      timer = undefined;
      const number = root.current ? currentAyah(root.current) : undefined;
      if (number === undefined || number === saved) return;
      saved = number;
      const body = { ayahId: firstAyahId + number - 1 };
      request("PUT", "/v1/reading-position", { body, keepalive: true })
        .then(() => queryClient.invalidateQueries({ queryKey: positionQuery.queryKey }))
        .catch(() => {
          saved = undefined; // не мешаем читать, попробуем при следующей прокрутке
        });
    };
    const onActivity = () => {
      wasActive.current = true;
      if (!isSignedIn) return;
      timer ??= setTimeout(save, SAVE_EVERY_MS);
    };
    const onLeave = () => {
      if (timer && document.visibilityState === "hidden") save();
    };

    if (wasActive.current || window.scrollY > 0) onActivity();
    window.addEventListener("scroll", onActivity, { passive: true });
    window.addEventListener("click", onActivity);
    document.addEventListener("visibilitychange", onLeave);
    return () => {
      if (timer) save();
      window.removeEventListener("scroll", onActivity);
      window.removeEventListener("click", onActivity);
      document.removeEventListener("visibilitychange", onLeave);
    };
  }, [root, firstAyahId, isSignedIn, queryClient]);
}
