"use client";

import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useRef } from "react";
import { PlayerBar } from "./player-bar";
import { useReaderSettings } from "./settings";
import { SettingsPanel } from "./settings-panel";
import { type Track, usePlayer } from "./use-player";

/** Оживляет готовую разметку аятов: настройки, нажатия на слова, плеер. */
export function Reader({ tracks, children }: { tracks: Track[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [settings, updateSettings] = useReaderSettings();
  const player = usePlayer(tracks, root);
  const { start } = player;

  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const play = event.target.closest("[data-play]");
    if (play) {
      start(tracks.findIndex((track) => track.number === Number(play.getAttribute("data-play"))));
      return;
    }
    const word = event.target.closest("[data-word]");
    if (!word) return;
    if (settings.translitVisibility === "tap") word.toggleAttribute("data-shown", true);
    const [ayah, position] = (word.getAttribute("data-word") ?? "").split(":").map(Number);
    start(
      tracks.findIndex((track) => track.number === ayah),
      { word: position },
    );
  };

  // Браузер ищет #ayah-5, пока на экране ещё скелет загрузки, и не находит.
  useEffect(() => {
    if (/^#ayah-\d+$/.test(location.hash)) document.querySelector(location.hash)?.scrollIntoView();
  }, []);

  // Внутри аята между словами ходят стрелками, Tab ведёт к следующему аяту.
  useEffect(() => {
    const element = root.current;
    const onKeyDown = (event: KeyboardEvent) => {
      const step = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
      const word = (event.target as Element).closest?.("[data-word]");
      if (!step || !word) return;
      const next = step === 1 ? word.nextElementSibling : word.previousElementSibling;
      if (!(next instanceof HTMLElement)) return;
      event.preventDefault();
      word.setAttribute("tabindex", "-1");
      next.setAttribute("tabindex", "0");
      next.focus();
    };
    element?.addEventListener("keydown", onKeyDown);
    return () => element?.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: нажатия приходят от кнопок внутри
    // biome-ignore lint/a11y/useKeyWithClickEvents: кнопки сами превращают Enter и пробел в click
    <div
      ref={root}
      onClick={onClick}
      data-translit-mode={settings.translitMode}
      data-translit-visibility={settings.translitVisibility}
      data-translation={settings.showTranslation ? "on" : "off"}
      style={{ "--arabic-size": `${settings.arabicSize / 16}rem` } as CSSProperties}
      className={tracks.length > 0 ? "pb-20" : ""}
    >
      <SettingsPanel settings={settings} onChange={updateSettings} />
      {children}
      {tracks.length > 0 && (
        <>
          <audio {...player.audioProps} />
          <PlayerBar player={player} tracks={tracks} />
        </>
      )}
    </div>
  );
}
