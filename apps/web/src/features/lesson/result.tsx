"use client";

import type { Answer, AttemptResponse } from "@oxu/shared";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { request } from "@/lib/client";
import { useErrorText } from "@/lib/use-error-text";

type SavedProps = {
  path: string;
  attempt: { id: string; answers: Record<string, Answer> };
  passedText: string;
  failedText: string;
  onRetry: () => void;
};

/** Отправляет ответы и показывает балл, посчитанный сервером. */
export function SavedResult({ path, attempt, passedText, failedText, onRetry }: SavedProps) {
  const t = useTranslations("lesson");
  const state = useTranslations("state");
  const errorText = useErrorText();
  // useQuery, а не эффект: повтор с тем же id безопасен, сервер вернёт прежний результат.
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["attempt", attempt.id],
    queryFn: () => request<AttemptResponse>("POST", path, { body: attempt }),
    staleTime: Number.POSITIVE_INFINITY,
  });

  if (!data) {
    if (isFetching || !error) return <p role="status">{t("saving")}</p>;
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p>{errorText(error)}</p>
        <button type="button" className="button" onClick={() => refetch()}>
          {state("retry")}
        </button>
      </div>
    );
  }
  const { score, passed, nextLesson } = data;
  return (
    <ResultView score={score} text={passed ? passedText : failedText}>
      {nextLesson && (
        <Link
          href={`/kurs/${nextLesson.slug}`}
          className={passed ? "button-primary text-center" : "button"}
        >
          {t("next", { title: nextLesson.titleAz })}
        </Link>
      )}
      {!passed && (
        <button type="button" className="button-primary" onClick={onRetry}>
          {t("again")}
        </button>
      )}
    </ResultView>
  );
}

type ViewProps = { score: number; text: string; children: ReactNode };

export function ResultView({ score, text, children }: ViewProps) {
  const t = useTranslations("lesson");
  const course = useTranslations("course");
  return (
    <>
      <p role="status">
        <span className="block font-semibold text-4xl">{t("score", { score })}</span>
        {text}
      </p>
      {children}
      <Link href="/kurs" className="button">
        {course("toCourse")}
      </Link>
    </>
  );
}
