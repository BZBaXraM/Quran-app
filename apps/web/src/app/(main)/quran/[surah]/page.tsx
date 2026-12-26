import { SURAH_COUNT } from "@oxu/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Arabic } from "@/components/arabic";
import { AyahView } from "@/features/quran/ayah-view";
import { Reader } from "@/features/quran/reader";
import { fetchSurah } from "@/lib/api";

// Пустой список: страница собирается при первом открытии и дальше раздаётся как статическая.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/quran/[surah]">): Promise<Metadata> {
  const data = await fetchSurah((await params).surah);
  return { title: data?.surah.nameAz };
}

export default async function SurahPage({ params }: PageProps<"/quran/[surah]">) {
  const data = await fetchSurah((await params).surah);
  if (!data) notFound();
  const t = await getTranslations("reader");
  const { surah, ayahs, translation, reciter } = data;
  const tracks = ayahs.flatMap(({ number, audio }) => (audio ? [{ number, ...audio }] : []));

  return (
    <Reader tracks={tracks} firstAyahId={ayahs[0]?.id ?? 1}>
      <header className="mb-6 text-center">
        <h1 className="font-semibold text-2xl">
          {surah.id}. {surah.nameAz}
        </h1>
        <Arabic as="p">{surah.nameAr}</Arabic>
        {surah.bismillah && (
          <Arabic as="p" className="mt-4">
            {surah.bismillah}
          </Arabic>
        )}
      </header>
      <ol className="flex flex-col gap-4">
        {ayahs.map((ayah) => (
          <AyahView key={ayah.id} surahId={surah.id} ayah={ayah} />
        ))}
      </ol>
      <footer className="mt-8 flex flex-col gap-4 text-muted text-sm">
        {translation && (
          <p className="translation">
            {t("translationBy", { name: translation.name })}{" "}
            <a className="underline" href={translation.sourceUrl}>
              QuranEnc.com {translation.version}
            </a>
          </p>
        )}
        {reciter && <p>{t("recitedBy", { name: reciter.name })}</p>}
        <nav aria-label={t("surahNav")} className="flex justify-between gap-3 text-base">
          {surah.id > 1 ? (
            <Link className="button text-foreground" href={`/quran/${surah.id - 1}`}>
              ← {t("previousSurah")}
            </Link>
          ) : (
            <span />
          )}
          {surah.id < SURAH_COUNT && (
            <Link className="button text-foreground" href={`/quran/${surah.id + 1}`}>
              {t("nextSurah")} →
            </Link>
          )}
        </nav>
      </footer>
    </Reader>
  );
}
