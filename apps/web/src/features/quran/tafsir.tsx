import type { TafsirResponse } from "@oxu/shared";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type RefObject, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { QueryError } from "@/components/query-error";
import { request } from "@/lib/client";

function Tafsir({ ayahId }: { ayahId: string }) {
  const t = useTranslations("reader");
  const { data, isError, refetch } = useQuery({
    queryKey: ["tafsir", ayahId],
    queryFn: () => request<TafsirResponse>("GET", `/v1/ayahs/${ayahId}/tafsir`),
    staleTime: Number.POSITIVE_INFINITY,
  });
  if (isError) return <QueryError onRetry={refetch} />;
  if (!data) return <div className="skeleton h-24" />;
  const { text, source } = data;
  return (
    <>
      <p>{text}</p>
      <p className="mt-2 text-muted text-sm">
        {t("tafsirBy", { name: source.name })}{" "}
        <a className="underline" href={source.sourceUrl}>
          QuranEnc.com {source.version}
        </a>
      </p>
    </>
  );
}

/** Блоки <details data-tafsir> отрисованы на сервере пустыми, текст загружается при открытии. */
export function useTafsir(root: RefObject<HTMLElement | null>) {
  const [opened, setOpened] = useState<HTMLElement[]>([]);

  const open = (details: HTMLElement) =>
    setOpened((list) => (list.includes(details) ? list : [...list, details]));

  // Блок могли открыть раньше, чем загрузился скрипт.
  useEffect(() => {
    setOpened([...(root.current?.querySelectorAll<HTMLElement>("[data-tafsir][open]") ?? [])]);
  }, [root]);

  const panels = opened.map((details) => {
    const ayahId = details.getAttribute("data-tafsir") ?? "";
    return createPortal(<Tafsir ayahId={ayahId} />, details.lastElementChild ?? details, ayahId);
  });
  return { open, panels };
}
