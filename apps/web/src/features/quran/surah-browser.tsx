"use client";

import { JUZ_COUNT, type SurahListItem } from "@oxu/shared";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Arabic } from "@/components/arabic";
import { filterSurahs } from "./search";

const JUZS = Array.from({ length: JUZ_COUNT }, (_, i) => i + 1);

export function SurahBrowser({ surahs }: { surahs: SurahListItem[] }) {
  const t = useTranslations("surahs");
  const [query, setQuery] = useState("");
  const [juz, setJuz] = useState<number | null>(null);
  const found = filterSurahs(surahs, query, juz);

  return (
    <>
      <search className="mb-4 flex gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-muted text-sm">
          {t("search")}
          <input
            type="search"
            className="field w-full text-base text-foreground"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-muted text-sm">
          {t("juz")}
          <select
            className="field text-base text-foreground"
            value={juz ?? ""}
            onChange={(event) => setJuz(event.target.value ? Number(event.target.value) : null)}
          >
            <option value="">{t("allJuz")}</option>
            {JUZS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </search>
      <p role="status" className={found.length === 0 ? "py-8 text-center text-muted" : "sr-only"}>
        {found.length === 0 ? t("empty") : t("found", { count: found.length })}
      </p>
      <ul className="flex flex-col gap-2">
        {found.map((surah) => (
          <li key={surah.id}>
            <Link
              href={`/quran/${surah.id}`}
              prefetch={false}
              className="flex min-h-16 items-center gap-4 rounded-xl border border-line bg-surface px-4 hover:border-accent"
            >
              <span className="w-8 text-center text-muted tabular-nums">{surah.id}</span>
              <span className="min-w-0 flex-1 py-2">
                <span className="block font-semibold">{surah.nameAz}</span>
                <span className="block text-muted text-sm">
                  {t(surah.revelation)} · {t("ayahCount", { count: surah.ayahCount })}
                </span>
              </span>
              <Arabic className="[--arabic-size:1.5rem]">{surah.nameAr}</Arabic>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
