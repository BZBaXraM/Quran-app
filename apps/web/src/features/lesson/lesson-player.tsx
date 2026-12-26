"use client";

import {
  type ExerciseView,
  isCorrect,
  LESSON_PASS_PERCENT,
  type LessonResponse,
} from "@oxu/shared";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Arabic } from "@/components/arabic";
import { useSession } from "@/features/account/session";
import { createUuid } from "@/lib/uuid";
import { Exercise } from "./exercises";
import { LessonFrame } from "./frame";
import { answer, localScore, next, startProgress } from "./progress";
import { ResultView, SavedResult } from "./result";

export function LessonPlayer({ lesson }: { lesson: LessonResponse }) {
  const [run, setRun] = useState(0);
  return <LessonRun key={run} lesson={lesson} onRetry={() => setRun(run + 1)} />;
}

function LessonRun({ lesson, onRetry }: { lesson: LessonResponse; onRetry: () => void }) {
  const t = useTranslations("lesson");
  const { intro, exercises } = lesson;
  const [card, setCard] = useState(0);
  const [progress, setProgress] = useState(() => startProgress(exercises));

  const total = intro.length + progress.queue.length;
  const introCard = intro[card];
  if (introCard) {
    const isLast = card === intro.length - 1;
    return (
      <LessonFrame done={card} total={total} step={`intro-${card}`}>
        <p className="text-muted">{lesson.titleAz}</p>
        <h1 tabIndex={-1} data-step-title className="font-semibold text-2xl outline-none">
          {introCard.title}
        </h1>
        <p className="whitespace-pre-line text-lg">{introCard.text}</p>
        <ul
          dir="rtl"
          className={`grid gap-2 empty:hidden ${introCard.examples.some(({ text }) => text.length > 4) ? "grid-cols-2" : "grid-cols-4"}`}
        >
          {introCard.examples.map((example) => (
            <li
              key={example.text}
              className="flex flex-col items-center px-2 text-center rounded-xl border border-line bg-surface pb-2"
            >
              <Arabic>{example.text}</Arabic>
              <span className="text-muted">{example.translit}</span>
            </li>
          ))}
        </ul>
        <button type="button" className="button-primary mt-auto" onClick={() => setCard(card + 1)}>
          {isLast ? t("start") : t("continue")}
        </button>
      </LessonFrame>
    );
  }

  const key = progress.queue[progress.at];
  const exercise = exercises.find((item) => item.key === key)?.exercise;
  if (!exercise) {
    return (
      <LessonFrame done={total} total={total} step="result">
        <h1 tabIndex={-1} data-step-title className="font-semibold text-2xl outline-none">
          {t("resultTitle")}
        </h1>
        <LessonResult lesson={lesson} first={progress.first} onRetry={onRetry} />
      </LessonFrame>
    );
  }

  const { current, at } = progress;
  return (
    <LessonFrame done={intro.length + at} total={total} step={`exercise-${at}`}>
      <Exercise
        key={at}
        exercise={exercise}
        given={current}
        onAnswer={(given) => setProgress((state) => answer(state, exercise, given))}
      />
      <Feedback
        exercise={exercise}
        given={current}
        onContinue={() => setProgress((state) => next(state))}
      />
    </LessonFrame>
  );
}

type FeedbackProps = {
  exercise: ExerciseView;
  given: ReturnType<typeof startProgress>["current"];
  onContinue: () => void;
};

function Feedback({ exercise, given, onContinue }: FeedbackProps) {
  const t = useTranslations("lesson");
  const button = useRef<HTMLButtonElement>(null);
  const isDone = given !== undefined;
  // Кнопки ответа уже недоступны, и фокус с них пропал бы.
  useEffect(() => {
    if (isDone) button.current?.focus();
  }, [isDone]);

  const result = isDone ? isCorrect(exercise, given) : null;
  return (
    <div className="mt-auto flex flex-col gap-3">
      <p role="status" className={result === false ? "text-danger" : "text-accent"}>
        {result === true && t("correct")}
        {result === false && <WrongText exercise={exercise} />}
      </p>
      {isDone && (
        <button ref={button} type="button" className="button-primary" onClick={onContinue}>
          {t("continue")}
        </button>
      )}
    </div>
  );
}

function WrongText({ exercise }: { exercise: ExerciseView }) {
  const t = useTranslations("lesson");
  const rules = useTranslations("rules");
  switch (exercise.type) {
    case "see_choose_translit":
      return t("wrong", { answer: exercise.options[exercise.answer] ?? "" });
    case "choose_rule": {
      const right = exercise.options[exercise.answer];
      return t("wrong", { answer: right ? rules(right) : "" });
    }
    case "translit_choose_arabic":
    case "listen_choose": {
      const right = exercise.options[exercise.answer];
      return (
        <>
          {t("wrong", { answer: right?.translit ?? "" })} <Arabic>{right?.text}</Arabic>
        </>
      );
    }
    case "build_word":
      return (
        <>
          {t("wrong", { answer: "" })}{" "}
          <Arabic>{exercise.answer.map((i) => exercise.tiles[i]).join("")}</Arabic>
        </>
      );
    default:
      return t("wrongMatch");
  }
}

type ResultProps = {
  lesson: LessonResponse;
  first: ReturnType<typeof startProgress>["first"];
  onRetry: () => void;
};

function LessonResult({ lesson, first, onRetry }: ResultProps) {
  const t = useTranslations("lesson");
  const account = useTranslations("account");
  const { data: session, isPending } = useSession();
  const [id] = useState(createUuid);
  const failedText = t("failedText", { percent: LESSON_PASS_PERCENT });

  if (isPending) return <p role="status">{t("saving")}</p>;
  if (session) {
    return (
      <SavedResult
        path={`/v1/lessons/${lesson.slug}/attempts`}
        attempt={{ id, answers: first }}
        passedText={t("passedText")}
        failedText={failedText}
        onRetry={onRetry}
      />
    );
  }
  const score = localScore(lesson.exercises, first);
  const passed = score >= LESSON_PASS_PERCENT;
  return (
    <ResultView score={score} text={passed ? t("passedText") : failedText}>
      <p>{t("guestResult")}</p>
      <Link href="/qeydiyyat?next=/kurs" className="button-primary">
        {account("signUp")}
      </Link>
      {!passed && (
        <button type="button" className="button" onClick={onRetry}>
          {t("again")}
        </button>
      )}
    </ResultView>
  );
}
