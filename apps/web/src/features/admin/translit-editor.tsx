"use client";

import type { AdminAyah, OverrideInput, SavedResponse } from "@oxu/shared";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Arabic } from "@/components/arabic";
import { request } from "@/lib/client";
import { useErrorText } from "@/lib/use-error-text";

/** Сохраняет правку, говорит о результате и просит сервер заново собрать страницу. */
function useSave() {
  const t = useTranslations("admin");
  const errorText = useErrorText();
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean }>();
  const save = async (method: "PUT" | "DELETE", path: string, body?: unknown) => {
    setIsSaving(true);
    setMessage(undefined);
    try {
      const { isPublished } = await request<SavedResponse>(method, path, { body });
      setMessage({ text: isPublished ? t("saved") : t("notPublished"), isError: !isPublished });
      router.refresh();
    } catch (err) {
      setMessage({ text: errorText(err), isError: true });
    } finally {
      setIsSaving(false);
    }
  };
  const status = (
    <p role="status" className={message?.isError ? "text-danger" : "text-accent"}>
      {message?.text}
    </p>
  );
  return { save, isSaving, status };
}

export function TranslitEditor({ ayah }: { ayah: AdminAyah }) {
  const t = useTranslations("admin");
  const { save, isSaving, status } = useSave();
  return (
    <>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-accent"
          checked={ayah.reviewed}
          disabled={isSaving}
          onChange={(event) =>
            save("PUT", `/v1/admin/ayahs/${ayah.id}/reviewed`, { reviewed: event.target.checked })
          }
        />
        {t("reviewed")}
      </label>
      {status}
      <ul className="mt-4 flex flex-col gap-4">
        {ayah.words.map((word) => (
          // key: после возврата к алгоритму поле показывает новое значение
          <WordForm key={`${word.wordId}-${word.translitFull}`} word={word} />
        ))}
      </ul>
    </>
  );
}

function WordForm({ word }: { word: AdminAyah["words"][number] }) {
  const t = useTranslations("admin");
  const { save, isSaving, status } = useSave();
  const [translitFull, setTranslitFull] = useState(word.translitFull);
  const [note, setNote] = useState(word.note ?? "");
  const path = `/v1/admin/translit/${word.wordId}`;
  return (
    <li className="rounded-xl border border-line bg-surface p-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const body: OverrideInput = { translitFull, note };
          void save("PUT", path, body);
        }}
      >
        <p className="flex flex-wrap items-center gap-3">
          <Arabic>{word.text}</Arabic>
          <span className="text-muted text-sm">{word.ref}</span>
          {word.isOverridden && <span className="text-accent text-sm">{t("overridden")}</span>}
        </p>
        <label className="flex flex-col gap-1">
          <span className="text-muted text-sm">{t("translit")}</span>
          <input
            className="field"
            required
            value={translitFull}
            onChange={(event) => setTranslitFull(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted text-sm">{t("note")}</span>
          <input className="field" value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="button-primary" disabled={isSaving}>
            {t("save")}
          </button>
          {word.isOverridden && (
            <button
              type="button"
              className="button"
              disabled={isSaving}
              onClick={() => save("DELETE", path)}
            >
              {t("restore")}
            </button>
          )}
          {status}
        </div>
      </form>
    </li>
  );
}
