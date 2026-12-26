import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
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
  const surahs = await fetchSurahs();
  return (
    <>
      <h1 className="mb-4 font-semibold text-2xl">{t("title")}</h1>
      <SavedPlaces />
      <SurahBrowser surahs={surahs} />
    </>
  );
}
