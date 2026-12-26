"use client";

import type { Answer, ExerciseView, PlacementQuestion } from "@oxu/shared";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Arabic } from "@/components/arabic";
import { Icon } from "@/components/icons";
import { PlayButton } from "./play-button";

const BIG = "[--arabic-size:3.5rem]";

/** Отрезок аята не помещается ни в крупный размер, ни в половину строки. */
const isLong = (texts: string[]) => texts.some((text) => text.length > 18);

function Prompt({ text }: { text: string }) {
  const size = isLong([text]) ? "[--arabic-size:2.25rem]" : BIG;
  return (
    <Arabic as="p" className={`text-center ${size}`}>
      {text}
    </Arabic>
  );
}

type Of<T extends ExerciseView["type"]> = Extract<ExerciseView, { type: T }>;
type Props<E> = {
  exercise: E;
  /** undefined, пока ответа нет. После ответа упражнение показывает разбор. */
  given: Answer | undefined;
  onAnswer: (answer: Answer) => void;
};

/** В тесте для пропуска модуля поля answer нет, поэтому разбора там не будет. */
export function Exercise(props: Props<ExerciseView | PlacementQuestion>) {
  const { exercise, given, onAnswer } = props;
  const t = useTranslations("lesson");
  const rules = useTranslations("rules");
  const right = "answer" in exercise ? exercise.answer : undefined;
  const choice = { given, right: typeof right === "number" ? right : undefined, onAnswer };

  switch (exercise.type) {
    case "see_choose_translit":
      return (
        <>
          <Title>{t("see")}</Title>
          <Prompt text={exercise.prompt.text} />
          <Options {...choice} isWide={isLong(exercise.options)}>
            {exercise.options}
          </Options>
        </>
      );
    case "translit_choose_arabic":
      return (
        <>
          <Title>{t("choose", { prompt: exercise.prompt })}</Title>
          <Options {...choice} isWide={isLong(exercise.options.map((option) => option.text))}>
            {exercise.options.map((option) => (
              <Arabic key={option.text}>{option.text}</Arabic>
            ))}
          </Options>
        </>
      );
    case "choose_rule":
      return (
        <>
          <Title>{t("rule")}</Title>
          <Prompt text={exercise.prompt.text} />
          {exercise.prompt.audio && <PlayButton clip={exercise.prompt.audio} />}
          <Options {...choice}>{exercise.options.map((rule) => rules(rule))}</Options>
        </>
      );
    case "listen_choose":
      return (
        <>
          <Title>{t("listen")}</Title>
          <PlayButton clip={exercise.audio} />
          <Options {...choice}>
            {exercise.options.map((option) => (
              <Arabic key={option.text}>{option.text}</Arabic>
            ))}
          </Options>
        </>
      );
    case "match_forms":
      return <MatchForms exercise={exercise} given={given} onAnswer={onAnswer} />;
    case "build_word":
      return <BuildWord exercise={exercise} given={given} onAnswer={onAnswer} />;
    case "read_aloud":
      return <ReadAloud exercise={exercise} given={given} onAnswer={onAnswer} />;
  }
}

function Title({ children }: { children: ReactNode }) {
  return (
    <h1 tabIndex={-1} data-step-title className="font-semibold text-xl outline-none">
      {children}
    </h1>
  );
}

/** Верно и неверно различаются значком и подписью, не только цветом. */
function Mark({ isRight }: { isRight: boolean }) {
  const t = useTranslations("lesson");
  return (
    <span className={isRight ? "text-accent" : "text-danger"}>
      <Icon name={isRight ? "check" : "cross"} />
      <span className="sr-only">{isRight ? t("right") : t("yours")}</span>
    </span>
  );
}

type OptionsProps = {
  children: ReactNode[];
  given: Answer | undefined;
  right: number | undefined;
  onAnswer: (answer: number) => void;
  isWide?: boolean;
};

function Options({ children, given, right, onAnswer, isWide = false }: OptionsProps) {
  const isDone = given !== undefined;
  return (
    <ul className={`grid gap-3 ${isWide ? "" : "grid-cols-2"}`}>
      {children.map((option, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: порядок вариантов не меняется
        <li key={i}>
          <button
            type="button"
            data-option={i}
            disabled={isDone}
            onClick={() => onAnswer(i)}
            className={`flex min-h-20 w-full items-center justify-center gap-2 rounded-xl border bg-surface px-3 text-xl ${
              isDone && i === right
                ? "border-accent"
                : isDone && i === given
                  ? "border-danger"
                  : "border-control"
            }`}
          >
            {option}
            {isDone && i === right && <Mark isRight />}
            {isDone && right !== undefined && i === given && i !== right && (
              <Mark isRight={false} />
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

function shuffled(length: number): number[] {
  return Array.from({ length }, (_, i) => ({ i, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ i }) => i);
}

function MatchForms({ exercise, given, onAnswer }: Props<Of<"match_forms">>) {
  const t = useTranslations("lesson");
  const { pairs } = exercise;
  // Случайный порядок безопасен: перед упражнениями всегда есть объяснение, на сервере их нет.
  const [order] = useState(() => shuffled(pairs.length));
  const [chosen, setChosen] = useState<(number | undefined)[]>(() => pairs.map(() => undefined));
  const [active, setActive] = useState(0);
  const isDone = given !== undefined;

  const assign = (form: number) => {
    const updated = chosen.map((value, i) =>
      i === active ? form : value === form ? undefined : value,
    );
    setChosen(updated);
    const empty = updated.indexOf(undefined);
    if (empty !== -1) setActive(empty);
  };
  const isFull = !chosen.includes(undefined);

  return (
    <>
      <Title>{t("match")}</Title>
      <p className="text-muted">{t("matchHint")}</p>
      <ul className="flex flex-col gap-2">
        {pairs.map((pair, i) => {
          const form = isDone ? i : chosen[i];
          return (
            <li key={pair.isolated}>
              <button
                type="button"
                disabled={isDone}
                aria-pressed={!isDone && i === active}
                onClick={() => setActive(i)}
                className="flex min-h-16 w-full items-center justify-center gap-6 rounded-xl border border-control bg-surface px-3 pb-2 aria-pressed:border-accent aria-pressed:bg-highlight"
              >
                <Arabic>{pair.isolated}</Arabic>
                <span aria-hidden="true">=</span>
                <span className="min-w-12">
                  {form === undefined ? "…" : <Arabic>{pairs[form]?.form}</Arabic>}
                </span>
                {isDone && <Mark isRight={chosen[i] === i} />}
              </button>
            </li>
          );
        })}
      </ul>
      {!isDone && (
        <>
          <div className="flex flex-wrap justify-center gap-3">
            {order.map((form) => (
              <button
                key={form}
                type="button"
                data-form={form}
                className={`button min-w-16 bg-surface pb-2 ${chosen.includes(form) ? "opacity-60" : ""}`}
                onClick={() => assign(form)}
              >
                <Arabic>{pairs[form]?.form}</Arabic>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="button-primary disabled:opacity-60"
            disabled={!isFull}
            onClick={() => onAnswer(chosen.filter((form) => form !== undefined))}
          >
            {t("check")}
          </button>
        </>
      )}
    </>
  );
}

function BuildWord({ exercise, given, onAnswer }: Props<Of<"build_word">>) {
  const t = useTranslations("lesson");
  const { target, tiles, answer } = exercise;
  const [chosen, setChosen] = useState<number[]>([]);
  const isDone = given !== undefined;
  return (
    <>
      <Title>{t("build")}</Title>
      <p className="text-muted">{t("buildHint")}</p>
      <Arabic as="p" className={`text-center ${BIG}`}>
        {target.text}
      </Arabic>
      <p className="flex min-h-20 items-center justify-center rounded-xl border border-control border-dashed bg-surface">
        <span className="sr-only">{t("built")}</span>
        <Arabic>{chosen.map((i) => tiles[i]).join("")}</Arabic>
      </p>
      {!isDone && (
        <>
          <div dir="rtl" className="flex flex-wrap justify-center gap-3">
            {tiles.map((tile, i) => (
              <button
                // biome-ignore lint/suspicious/noArrayIndexKey: буквы повторяются, порядок постоянный
                key={i}
                type="button"
                data-tile={i}
                className="button min-w-16 bg-surface pb-2 disabled:opacity-40"
                disabled={chosen.includes(i) || chosen.length === answer.length}
                onClick={() => setChosen([...chosen, i])}
              >
                <Arabic>{tile}</Arabic>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="button"
              disabled={chosen.length === 0}
              onClick={() => setChosen(chosen.slice(0, -1))}
            >
              {t("undo")}
            </button>
            <button
              type="button"
              className="button-primary flex-1 disabled:opacity-60"
              disabled={chosen.length !== answer.length}
              onClick={() => onAnswer(chosen)}
            >
              {t("check")}
            </button>
          </div>
        </>
      )}
    </>
  );
}

function ReadAloud({ exercise, given, onAnswer }: Props<Of<"read_aloud">>) {
  const t = useTranslations("lesson");
  const [isRevealed, setIsRevealed] = useState(false);
  const { text, translit, audio } = exercise.prompt;
  return (
    <>
      <Title>{t("readAloud")}</Title>
      <p className="text-muted">{t("readAloudHint")}</p>
      <Prompt text={text} />
      {isRevealed ? (
        <>
          <p role="status" className="text-center text-2xl">
            {translit}
          </p>
          {audio && <PlayButton clip={audio} />}
          {given === undefined && (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="button" onClick={() => onAnswer(false)}>
                {t("readWrong")}
              </button>
              <button type="button" className="button" onClick={() => onAnswer(true)}>
                {t("readRight")}
              </button>
            </div>
          )}
        </>
      ) : (
        <button type="button" className="button-primary" onClick={() => setIsRevealed(true)}>
          {t("reveal")}
        </button>
      )}
    </>
  );
}
