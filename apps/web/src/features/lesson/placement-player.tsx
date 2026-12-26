"use client";

import { type Answer, PLACEMENT_PASS_PERCENT, type PlacementResponse } from "@oxu/shared";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Exercise } from "./exercises";
import { LessonFrame } from "./frame";
import { SavedResult } from "./result";

type Props = { id: string; module: string; placement: PlacementResponse };

/** Тест для пропуска модуля: без разбора ответов, балл только в конце. */
export function PlacementPlayer({ id, module, placement }: Props) {
  const t = useTranslations("lesson");
  const router = useRouter();
  const { titleAz, questions } = placement;
  const [isStarted, setIsStarted] = useState(false);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const at = Object.keys(answers).length;
  const question = questions[at];

  if (!isStarted) {
    return (
      <LessonFrame done={0} total={questions.length} step="intro">
        <h1 className="font-semibold text-2xl">{t("placementTitle", { title: titleAz })}</h1>
        <p className="text-lg">{t("placementIntro")}</p>
        <button type="button" className="button-primary mt-auto" onClick={() => setIsStarted(true)}>
          {t("start")}
        </button>
      </LessonFrame>
    );
  }
  if (!question) {
    return (
      <LessonFrame done={at} total={questions.length} step="result">
        <h1 tabIndex={-1} data-step-title className="font-semibold text-2xl outline-none">
          {t("resultTitle")}
        </h1>
        <SavedResult
          path={`/v1/modules/${module}/placement`}
          attempt={{ id, answers }}
          passedText={t("placementPassed")}
          failedText={t("placementFailed", { percent: PLACEMENT_PASS_PERCENT })}
          // Страница создаёт новый id, а с ним и новые вопросы.
          onRetry={() => router.refresh()}
        />
      </LessonFrame>
    );
  }
  return (
    <LessonFrame done={at} total={questions.length} step={question.key}>
      <Exercise
        key={question.key}
        exercise={question.exercise}
        given={undefined}
        onAnswer={(answer) => setAnswers({ ...answers, [question.key]: answer })}
      />
    </LessonFrame>
  );
}
