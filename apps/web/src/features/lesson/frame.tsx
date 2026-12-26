"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef } from "react";
import { Icon } from "@/components/icons";

type Props = {
  done: number;
  total: number;
  /** Меняется на каждом шаге: фокус переходит к новому заданию, экран прокручивается вверх. */
  step: string;
  children: ReactNode;
};

/** Урок на весь экран: закрыть, полоса прогресса, текущий шаг. */
export function LessonFrame({ done, total, step, children }: Props) {
  const t = useTranslations("lesson");
  const main = useRef<HTMLElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo(0, 0);
    main.current?.querySelector<HTMLElement>("[data-step-title]")?.focus();
  }, [step]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-3 pb-8">
      <header className="mb-4 flex items-center gap-3">
        <Link
          href="/kurs"
          aria-label={t("close")}
          className="inline-flex size-11 items-center justify-center"
        >
          <Icon name="cross" />
        </Link>
        <progress aria-label={t("progress")} value={done} max={total} className="progress flex-1" />
      </header>
      <main ref={main} className="flex flex-1 flex-col gap-5">
        {children}
      </main>
    </div>
  );
}
