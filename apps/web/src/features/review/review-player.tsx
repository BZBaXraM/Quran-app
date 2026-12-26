"use client";

import type { DueCard, Review, ReviewResponse } from "@oxu/shared";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Arabic } from "@/components/arabic";
import { PlayButton } from "@/features/lesson/play-button";
import { request } from "@/lib/client";
import { useErrorText } from "@/lib/use-error-text";
import { createUuid } from "@/lib/uuid";

const RATINGS = [
  { rating: 1, label: "again" },
  { rating: 2, label: "hard" },
  { rating: 3, label: "good" },
  { rating: 4, label: "easy" },
] as const;

export function ReviewPlayer({ cards }: { cards: DueCard[] }) {
  const t = useTranslations("review");
  // Список с сервера только начальный: карточка, срок которой снова сегодня, встаёт в конец.
  const [queue, setQueue] = useState(cards);
  const [reviewed, setReviewed] = useState(0);
  const [card, ...rest] = queue;

  if (!card) {
    const isEmpty = cards.length === 0;
    return (
      <div role="status" className="flex flex-col items-start gap-4">
        <h2 className="font-semibold text-xl">{isEmpty ? t("emptyTitle") : t("doneTitle")}</h2>
        <p>{isEmpty ? t("emptyText") : t("doneText", { count: reviewed })}</p>
        <Link href="/panel" className="button-primary">
          {t("toPanel")}
        </Link>
      </div>
    );
  }
  return (
    <ReviewCard
      key={reviewed}
      card={card}
      left={queue.length}
      onRated={({ isDueToday }) => {
        setQueue(isDueToday ? [...rest, { ...card, isNew: false }] : rest);
        setReviewed(reviewed + 1);
      }}
    />
  );
}

type Props = { card: DueCard; left: number; onRated: (result: ReviewResponse) => void };

function ReviewCard({ card, left, onRated }: Props) {
  const t = useTranslations("review");
  const errorText = useErrorText();
  const [id] = useState(createUuid); // один на показ карточки: повтор после сбоя не удвоит оценку
  const [isRevealed, setIsRevealed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>();
  const front = useRef<HTMLDivElement>(null);
  const { text, translit, audio } = card.front;

  // Нажатая кнопка исчезла вместе с прошлой карточкой, фокус переходит к новой.
  useEffect(() => front.current?.focus({ preventScroll: true }), []);

  const rate = async (rating: Review["rating"]) => {
    setError(undefined);
    setIsSaving(true);
    try {
      const body: Review = { id, rating };
      onRated(await request<ReviewResponse>("POST", `/v1/reviews/${card.id}`, { body }));
    } catch (err) {
      setError(errorText(err));
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <p className="flex justify-between text-muted">
        <span>{t("left", { count: left })}</span>
        {card.isNew && <span>{t("new")}</span>}
      </p>
      <div
        ref={front}
        tabIndex={-1}
        className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-line bg-surface p-4 outline-none [--arabic-size:3.5rem]"
      >
        <Arabic>{text}</Arabic>
        <p role="status" className="text-2xl empty:hidden">
          {isRevealed && translit}
        </p>
        {isRevealed && audio && <PlayButton clip={audio} />}
      </div>
      {isRevealed ? (
        <fieldset>
          <legend className="mb-2 text-muted">{t("rate")}</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {RATINGS.map(({ rating, label }) => (
              <button
                key={rating}
                type="button"
                className="button bg-surface"
                disabled={isSaving}
                onClick={() => rate(rating)}
              >
                {t(label)}
              </button>
            ))}
          </div>
        </fieldset>
      ) : (
        <button type="button" className="button-primary" onClick={() => setIsRevealed(true)}>
          {t("reveal")}
        </button>
      )}
      <p role="alert" className="text-danger empty:hidden">
        {error}
      </p>
    </div>
  );
}
