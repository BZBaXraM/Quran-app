"use client";

import type { WordTiming } from "@oxu/shared";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { wordAt } from "./timing";

export type Track = { number: number; url: string; timing: WordTiming[] | null };
/** 0 означает «без конца». */
export const REPEATS = [1, 3, 5, 0] as const;
export const RATES = [0.75, 1] as const;

export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "error";

// Место, закрытое плеером и нижним меню: слово под ними считается невидимым.
const COVERED_BOTTOM = 180;
const COVERED_TOP = 16;
const LOAD_TIMEOUT_MS = 15_000;

/**
 * Один <audio> на страницу. Подсветка слов меняет атрибуты прямо в DOM:
 * перерисовывать всю суру на каждое слово слишком дорого.
 */
export function usePlayer(tracks: Track[], root: RefObject<HTMLElement | null>) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [status, setStatus] = useState<PlayerStatus>("idle");
  const [index, setIndex] = useState(0);
  const [repeat, setRepeat] = useState<number>(1);
  const [rate, setRate] = useState<number>(1);

  // То, что нужно обработчикам аудио и не влияет на отрисовку.
  const session = useRef({ index: 0, plays: 0, stopAt: null as number | null, lastWord: "" });
  const activeWord = useRef<Element | null>(null);

  const highlight = useCallback(
    (key: string | null) => {
      if ((key ?? "") === session.current.lastWord) return;
      session.current.lastWord = key ?? "";
      activeWord.current?.removeAttribute("data-active");
      const element = key ? root.current?.querySelector(`[data-word="${key}"]`) : null;
      activeWord.current = element ?? null;
      if (!element) return;
      element.setAttribute("data-active", "");
      scrollToVisible(element);
    },
    [root],
  );

  /** Начинает аят. word: проиграть только отрезок этого слова. */
  const start = useCallback(
    (nextIndex: number, options: { word?: number; plays?: number } = {}) => {
      const audio = audioRef.current;
      const track = tracks[nextIndex];
      if (!audio || !track) return;
      const segment = track.timing?.find(([position]) => position === options.word);
      session.current.index = nextIndex;
      session.current.plays = options.plays ?? 1;
      session.current.stopAt = segment ? segment[2] : null;
      setIndex(nextIndex);
      setStatus("loading");
      highlight(null);
      if (audio.getAttribute("src") !== track.url || audio.error) audio.src = track.url;
      seek(audio, segment ? segment[1] / 1000 : 0);
      // Отказ означает, что запуск прервал следующий start или ошибка загрузки: её покажет onError.
      audio.play().catch(() => {});
      if (!segment && !track.timing) {
        const ayah = root.current?.querySelector(`[data-ayah="${track.number}"]`);
        if (ayah) scrollToVisible(ayah);
      }
    },
    [tracks, highlight, root],
  );

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (status === "playing" || status === "loading") {
      audio.pause();
      setStatus("paused");
    } else if (status === "paused" && session.current.stopAt === null) {
      audio.play().catch(() => {});
    } else {
      start(session.current.index);
    }
  }, [status, start]);

  // Подсветка следует за currentTime, а не за таймером: верна при любой скорости и после пауз.
  useEffect(() => {
    if (status !== "playing") return;
    let frame = 0;
    const tick = () => {
      const audio = audioRef.current;
      const track = tracks[session.current.index];
      if (audio && track) {
        const ms = audio.currentTime * 1000;
        const { stopAt } = session.current;
        if (stopAt !== null && ms >= stopAt) {
          audio.pause();
          highlight(null);
          setStatus("idle");
          return;
        }
        const word = track.timing ? wordAt(track.timing, ms) : null;
        highlight(word === null ? null : `${track.number}:${word}`);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [status, tracks, highlight]);

  // Сервер аудио иногда не отвечает вовсе, и события error тогда не бывает.
  useEffect(() => {
    if (status !== "loading") return;
    const timer = setTimeout(() => {
      const audio = audioRef.current;
      audio?.removeAttribute("src");
      audio?.load();
      setStatus("error");
    }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = rate;
    audio.defaultPlaybackRate = rate; // её получит следующий аят: новый src сбрасывает скорость
  }, [rate]);

  const audioProps = {
    ref: audioRef,
    preload: "none" as const,
    onPlaying: () => setStatus("playing"),
    onWaiting: () => setStatus((s) => (s === "playing" ? "loading" : s)),
    onError: () => {
      highlight(null);
      setStatus("error");
    },
    onEnded: () => {
      const { index: current, plays, stopAt } = session.current;
      highlight(null);
      if (stopAt !== null) setStatus("idle");
      else if (repeat === 0 || plays < repeat) start(current, { plays: plays + 1 });
      else if (current + 1 < tracks.length) start(current + 1);
      else setStatus("idle");
    },
  };

  return {
    audioProps,
    status,
    index,
    repeat,
    setRepeat,
    rate,
    setRate,
    start,
    toggle,
  };
}

function seek(audio: HTMLAudioElement, seconds: number) {
  if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
    audio.currentTime = seconds;
    return;
  }
  // До загрузки метаданных Safari не запоминает currentTime. Срабатывает только для этого src.
  const { src } = audio;
  audio.addEventListener(
    "loadedmetadata",
    () => {
      if (audio.src === src) audio.currentTime = seconds;
    },
    { once: true },
  );
}

function scrollToVisible(element: Element) {
  const { top, bottom } = element.getBoundingClientRect();
  if (top >= COVERED_TOP && bottom <= window.innerHeight - COVERED_BOTTOM) return;
  const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ block: "center", behavior: isReduced ? "instant" : "smooth" });
}
