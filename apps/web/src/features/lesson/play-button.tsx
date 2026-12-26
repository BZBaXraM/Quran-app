"use client";

import type { Clip } from "@oxu/shared";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

/** Проигрывает запись целиком или отрезок со словом. */
export function PlayButton({ clip }: { clip: Clip }) {
  const t = useTranslations("lesson");
  const audio = useRef<HTMLAudioElement>(null);
  const frame = useRef(0);
  const [hasError, setHasError] = useState(false);
  const { url, startMs = 0, endMs } = clip;

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const play = async () => {
    const element = audio.current;
    if (!element) return;
    setHasError(false);
    cancelAnimationFrame(frame.current);
    const stopAtEnd = () => {
      if (endMs !== undefined && element.currentTime * 1000 >= endMs) element.pause();
      else if (!element.paused) frame.current = requestAnimationFrame(stopAtEnd);
    };
    try {
      if (element.error) element.load();
      element.currentTime = startMs / 1000;
      await element.play();
      stopAtEnd();
    } catch {
      setHasError(true);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      {/* biome-ignore lint/a11y/useMediaCaption: рядом с кнопкой есть и текст, и транскрипция */}
      <audio ref={audio} src={url} preload="auto" />
      <button type="button" className="button" onClick={play}>
        <Icon name="sound" />
        {t("play")}
      </button>
      <p role="alert" className="text-danger empty:hidden">
        {hasError && t("audioError")}
      </p>
    </div>
  );
}
