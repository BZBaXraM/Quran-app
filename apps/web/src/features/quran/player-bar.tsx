"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@/components/icons";
import { RATES, REPEATS, type Track, type usePlayer } from "./use-player";

type Props = { player: ReturnType<typeof usePlayer>; tracks: Track[] };

const ROUND = "inline-flex size-11 items-center justify-center rounded-full disabled:opacity-40";

export function PlayerBar({ player, tracks }: Props) {
  const t = useTranslations("player");
  const { status, index, repeat, rate, start, toggle } = player;
  const isPlaying = status === "playing" || status === "loading";
  return (
    <section
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-line border-t bg-surface"
    >
      <p role="status" className={status === "error" ? "px-4 pt-2 text-center text-sm" : "sr-only"}>
        {status === "error" && t("error")}
        {status === "loading" && t("loading")}
      </p>
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-1 px-2">
        <span className="w-12 text-center text-muted text-sm tabular-nums">
          {t("ayah", { number: tracks[index]?.number ?? 1 })}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className={ROUND}
            aria-label={t("previous")}
            disabled={index === 0}
            onClick={() => start(index - 1)}
          >
            <Icon name="previous" />
          </button>
          <button
            type="button"
            className={`${ROUND} bg-accent text-on-accent`}
            aria-label={isPlaying ? t("pause") : t("play")}
            onClick={toggle}
          >
            <Icon name={isPlaying ? "pause" : "play"} />
          </button>
          <button
            type="button"
            className={ROUND}
            aria-label={t("next")}
            disabled={index >= tracks.length - 1}
            onClick={() => start(index + 1)}
          >
            <Icon name="next" />
          </button>
        </div>
        <div className="flex items-center gap-1 text-sm">
          <select
            aria-label={t("repeat")}
            className="field px-1"
            value={repeat}
            onChange={(event) => player.setRepeat(Number(event.target.value))}
          >
            {REPEATS.map((value) => (
              <option key={value} value={value}>
                {value === 0 ? t("repeatForever") : t("times", { count: value })}
              </option>
            ))}
          </select>
          <select
            aria-label={t("rate")}
            className="field px-1"
            value={rate}
            onChange={(event) => player.setRate(Number(event.target.value))}
          >
            {RATES.map((value) => (
              <option key={value} value={value}>
                {t("rateValue", { rate: String(value).replace(".", ",") })}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
