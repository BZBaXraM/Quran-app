import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

// Версии должны совпадать с файлами в data/raw (раздел «Источники» в README).
const SOURCES = [
  { key: "text", name: "Tanzil", version: "Uthmani 1.1", href: "https://tanzil.net" },
  {
    key: "translation",
    name: "QuranEnc.com",
    version: "v1.0.4",
    href: "https://quranenc.com/en/browse/azeri_musayev",
  },
  {
    key: "tafsir",
    name: "QuranEnc.com",
    version: "v1.0.0",
    href: "https://quranenc.com/az/browse/azeri_mokhtasar",
  },
  { key: "audio", name: "EveryAyah", version: "Husary Muallim", href: "https://everyayah.com" },
  {
    key: "timings",
    name: "cpfair/quran-align",
    version: "2016-11-24",
    href: "https://github.com/cpfair/quran-align",
  },
  {
    key: "arabicFont",
    name: "Amiri Quran",
    version: "1.003",
    href: "https://github.com/aliftype/amiri",
  },
  {
    key: "interfaceFont",
    name: "Noto Sans",
    version: null,
    href: "https://fonts.google.com/noto/specimen/Noto+Sans",
  },
] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("about");
  return { title: t("title") };
}

export default async function AboutPage() {
  const t = await getTranslations("about");
  return (
    <>
      <h1 className="mb-2 font-semibold text-2xl">{t("title")}</h1>
      <p className="mb-6 text-muted">{t("intro")}</p>
      <h2 className="mb-3 font-semibold text-xl">{t("sources")}</h2>
      <ul className="flex flex-col gap-4">
        {SOURCES.map(({ key, name, version, href }) => (
          <li key={key} className="rounded-xl border border-line bg-surface p-4">
            <h3 className="text-muted text-sm">{t(`${key}.title`)}</h3>
            <p className="font-semibold">
              <a className="inline-flex min-h-11 items-center underline" href={href}>
                {name}
              </a>
              {version && ` ${version}`}
            </p>
            <p>{t(`${key}.terms`)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
