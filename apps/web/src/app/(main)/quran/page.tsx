import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/icons";
import { SavedPlaces } from "@/features/quran/saved-places";
import { SurahBrowser } from "@/features/quran/surah-browser";
import { fetchSurahs } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("surahs");
  return { title: t("title") };
}

export default async function QuranPage() {
  await connection(); // при сборке API не запущен; ответ API кешируется
  const t = await getTranslations("surahs");
  const nav = await getTranslations("nav");
  const surahs = await fetchSurahs();
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="font-semibold text-2xl">{t("title")}</h1>
        <Link
          href="/parametrler"
          aria-label={nav("settings")}
          className="inline-flex size-11 items-center justify-center"
        >
          <Icon name="settings" />
        </Link>
      </div>
      <SavedPlaces />
      <SurahBrowser surahs={surahs} />
    </>
  );
}
