import Link from "next/link";
import { useTranslations } from "next-intl";

export default function NotFound() {
  const t = useTranslations("state");
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="font-semibold text-2xl">{t("notFoundTitle")}</h1>
      <Link href="/quran" className="button">
        {t("toQuran")}
      </Link>
    </main>
  );
}
