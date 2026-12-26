import { APP_NAME } from "@oxu/shared";
import Link from "next/link";
import { useTranslations } from "next-intl";

export default function HomePage() {
  const t = useTranslations("home");
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6 py-12">
      <p className="font-semibold text-accent">{APP_NAME}</p>
      <h1 className="font-semibold text-3xl leading-tight">{t("title")}</h1>
      <p className="text-lg text-muted">{t("description")}</p>
      <p className="mt-4 flex flex-wrap items-center gap-3">
        <Link href="/quran" className="button-primary">
          {t("read")}
        </Link>
        <Link href="/elifba" className="button">
          {t("alphabet")}
        </Link>
      </p>
      <p>
        <Link href="/haqqinda" className="inline-flex min-h-11 items-center text-muted underline">
          {t("about")}
        </Link>
      </p>
    </main>
  );
}
