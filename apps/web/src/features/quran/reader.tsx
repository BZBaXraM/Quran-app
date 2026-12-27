"use client";

import { useTranslations } from "next-intl";
import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useRef } from "react";
import { ReaderFields } from "@/features/settings/fields";
import { useSettings } from "@/features/settings/use-settings";
import { PlayerBar } from "./player-bar";
import { useTafsir } from "./tafsir";
import { useBookmarkButtons } from "./use-bookmarks";
import { type Track, usePlayer } from "./use-player";
import { useReadingPosition } from "./use-reading-position";

type Props = { tracks: Track[]; firstAyahId: number; children: ReactNode };

/** Оживляет готовую разметку аятов: настройки, нажатия на слова, закладки, плеер. */
export function Reader({ tracks, firstAyahId, children }: Props) {
  const t = useTranslations("readerSettings");
  const root = useRef<HTMLDivElement>(null);
  const [settings, updateSettings] = useSettings();
  const player = usePlayer(tracks, root);
  const { start } = player;
  const bookmarks = useBookmarkButtons(root);
  const tafsir = useTafsir(root);
  useReadingPosition(root, firstAyahId);

  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const bookmark = event.target.closest("[data-bookmark]");
    if (bookmark) {
      bookmarks.toggle(Number(bookmark.getAttribute("data-bookmark")));
      return;
    }
    const details = event.target.closest("summary")?.closest<HTMLElement>("[data-tafsir]");
    if (details) {
      tafsir.open(details);
      return;
    }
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
      <details className="mb-4 rounded-xl border border-line bg-surface px-4">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
          {t("title")}
        </summary>
        <div className="pt-2 pb-4">
          <ReaderFields settings={settings} onChange={updateSettings} />
        </div>
      </details>
      <p
        role="alert"
        className="fixed inset-x-4 top-4 z-30 mx-auto max-w-xl rounded-xl border border-danger bg-surface p-4 text-danger empty:hidden"
      >
        {bookmarks.error}
      </p>
      {children}
      {tafsir.panels}
      {tracks.length > 0 && (
        <>
          <audio {...player.audioProps} />
          <PlayerBar player={player} tracks={tracks} />
        </>
      )}
    </div>
  );
}
