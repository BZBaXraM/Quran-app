"use client";

import { type AdminLesson, type LessonInput, type LessonProblem, RULES } from "@oxu/shared";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Arabic } from "@/components/arabic";
import { ClientError, request } from "@/lib/client";
import { useErrorText } from "@/lib/use-error-text";
import {
  EXERCISE_TYPES,
  type ExerciseForm,
  fromForm,
  hasAnswer,
  hasLines,
  hasPrompt,
  refToText,
  splitLines,
  textToRef,
  toForm,
} from "./exercise-form";

type Words = AdminLesson["words"];
type Card = { id: string; title: string; text: string; examples: string };
type Item = ExerciseForm & { id: string };

const MAX_CARDS = 4;
const MAX_EXERCISES = 12;
const newId = () => Math.random().toString(36).slice(2);

const startCards = ({ lesson }: AdminLesson): Card[] =>
  lesson.intro.map((card, i) => ({
    ...card,
    id: `card-${i}`,
    examples: card.examples.map(refToText).join("\n"),
  }));
const startItems = ({ lesson }: AdminLesson): Item[] =>
  lesson.exercises.map((exercise, i) => ({ ...toForm(exercise), id: `exercise-${i}` }));

export function LessonEditor({ initial }: { initial: AdminLesson }) {
  const t = useTranslations("admin");
  const describe = useProblemText();
  const [title, setTitle] = useState(initial.lesson.titleAz);
  const [cards, setCards] = useState(() => startCards(initial));
  const [items, setItems] = useState(() => startItems(initial));
  const [cardKeys, setCardKeys] = useState(initial.lesson.items.join("\n"));
  const [words, setWords] = useState(initial.words);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string>();

  const change = <T extends { id: string }>(list: T[], id: string, patch: Partial<NoInfer<T>>) =>
    list.map((item) => (item.id === id ? { ...item, ...patch } : item));

  const save = async () => {
    setError(undefined);
    setStatus("saving");
    const body: LessonInput = {
      titleAz: title,
      intro: cards.map((card) => ({
        title: card.title,
        text: card.text,
        examples: splitLines(card.examples).map(textToRef),
      })),
      exercises: items.map(fromForm),
      items: splitLines(cardKeys),
    };
    try {
      const path = `/v1/admin/lessons/${initial.lesson.slug}`;
      setWords((await request<AdminLesson>("PUT", path, { body })).words);
      setStatus("saved");
    } catch (err) {
      setError(describe(err));
      setStatus("idle");
    }
  };

  return (
    <form
      className="flex flex-col gap-6"
      onChange={() => setStatus("idle")}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <TextField label={t("lessonTitle")} value={title} onChange={setTitle} />

      <h2 className="font-semibold text-xl">{t("intro")}</h2>
      {cards.map((card, i) => (
        <fieldset key={card.id} className="flex flex-col gap-3 rounded-xl border border-line p-4">
          <legend className="px-1 font-semibold">{t("card", { number: i + 1 })}</legend>
          <TextField
            label={t("cardTitle")}
            value={card.title}
            onChange={(title) => setCards(change(cards, card.id, { title }))}
          />
          <TextArea
            label={t("cardText")}
            value={card.text}
            onChange={(text) => setCards(change(cards, card.id, { text }))}
          />
          <TextArea
            label={t("examples")}
            value={card.examples}
            onChange={(examples) => setCards(change(cards, card.id, { examples }))}
          />
          <Preview refs={splitLines(card.examples)} words={words} />
          {cards.length > 1 && (
            <RemoveButton onClick={() => setCards(cards.filter(({ id }) => id !== card.id))} />
          )}
        </fieldset>
      ))}
      {cards.length < MAX_CARDS && (
        <button
          type="button"
          className="button self-start"
          onClick={() => setCards([...cards, { id: newId(), title: "", text: "", examples: "" }])}
        >
          {t("addCard")}
        </button>
      )}

      <h2 className="font-semibold text-xl">{t("exercises")}</h2>
      <p className="text-muted text-sm">{t("exercisesHint")}</p>
      {items.map((item, i) => (
        <fieldset key={item.id} className="flex flex-col gap-3 rounded-xl border border-line p-4">
          <legend className="px-1 font-semibold">{t("exercise", { number: i + 1 })}</legend>
          <ExerciseFields
            item={item}
            onChange={(patch) => setItems(change(items, item.id, patch))}
          />
          <Preview refs={[item.prompt.trim(), ...splitLines(item.lines)]} words={words} />
          <RemoveButton onClick={() => setItems(items.filter(({ id }) => id !== item.id))} />
        </fieldset>
      ))}
      {items.length < MAX_EXERCISES && (
        <button
          type="button"
          className="button self-start"
          onClick={() =>
            setItems([
              ...items,
              { id: newId(), type: "see_choose_translit", prompt: "", lines: "", answer: "" },
            ])
          }
        >
          {t("addExercise")}
        </button>
      )}

      <TextArea label={t("items")} value={cardKeys} onChange={setCardKeys} rows={8} />
      <div className="sticky bottom-20 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3">
        <button type="submit" className="button-primary" disabled={status === "saving"}>
          {t("save")}
        </button>
        <p role="status">{status === "saved" && t("saved")}</p>
        <p role="alert" className="text-danger">
          {error}
        </p>
      </div>
    </form>
  );
}

type ProblemDetails = { problem: LessonProblem; exercise: number | null; value: string | null };

/** Сервер называет номер упражнения и вид ошибки, остальное как у всех запросов. */
function useProblemText() {
  const t = useTranslations("admin");
  const errorText = useErrorText();
  return (err: unknown) => {
    const { problem, exercise, value } = (
      err instanceof ClientError ? err.details : {}
    ) as Partial<ProblemDetails>;
    if (!problem) return errorText(err);
    return t(`problem.${problem}`, { number: exercise ?? 0, value: value ?? "" });
  };
}

function ExerciseFields({
  item,
  onChange,
}: {
  item: ExerciseForm;
  onChange: (patch: Partial<ExerciseForm>) => void;
}) {
  const t = useTranslations("admin");
  const rules = useTranslations("rules");
  const { type } = item;
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="text-muted text-sm">{t("type")}</span>
        <select
          className="field"
          value={type}
          onChange={(event) => onChange({ type: event.target.value as ExerciseForm["type"] })}
        >
          {EXERCISE_TYPES.map((value) => (
            <option key={value} value={value}>
              {t(`types.${value}`)}
            </option>
          ))}
        </select>
      </label>
      {hasPrompt(type) && (
        <TextField
          label={type === "listen_choose" ? t("audioKey") : t("prompt")}
          value={item.prompt}
          onChange={(prompt) => onChange({ prompt })}
        />
      )}
      {hasLines(type) && (
        <TextArea
          label={
            type === "match_forms" ? t("pairs") : type === "build_word" ? t("tiles") : t("options")
          }
          value={item.lines}
          onChange={(lines) => onChange({ lines })}
        />
      )}
      {type === "choose_rule" && (
        <p className="text-muted text-sm">
          {RULES.map((rule) => `${rule}: ${rules(rule)}`).join(" · ")}
        </p>
      )}
      {hasAnswer(type) && (
        <TextField
          label={type === "build_word" ? t("order") : t("answer")}
          value={item.answer}
          onChange={(answer) => onChange({ answer })}
        />
      )}
    </>
  );
}

/** Слова по ссылкам. Новая ссылка появится здесь после сохранения. */
function Preview({ refs, words }: { refs: string[]; words: Words }) {
  const found = words.filter((word) => refs.includes(word.ref));
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 empty:hidden [--arabic-size:1.5rem]">
      {found.map((word) => (
        <li key={word.ref} className="text-sm">
          <Arabic>{word.text}</Arabic> {word.translit}{" "}
          <span className="text-muted">({word.ref})</span>
        </li>
      ))}
    </ul>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("admin");
  return (
    <button type="button" className="button self-start text-danger" onClick={onClick}>
      {t("remove")}
    </button>
  );
}

type FieldProps = { label: string; value: string; onChange: (value: string) => void };

function TextField({ label, value, onChange }: FieldProps) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-muted text-sm">{label}</span>
      <input
        className="field"
        dir="auto"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function TextArea({ label, value, onChange, rows = 4 }: FieldProps & { rows?: number }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-muted text-sm">
        {label}
      </label>
      <textarea
        id={id}
        className="field py-2"
        dir="auto"
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
