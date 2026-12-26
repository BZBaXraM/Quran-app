import Link from "next/link";
import { useTranslations } from "next-intl";

export function LockedLesson() {
  const t = useTranslations("course");
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-4">
      <h1 className="font-semibold text-2xl">{t("lockedTitle")}</h1>
      <p>{t("lockedText")}</p>
      <Link href="/kurs" className="button-primary">
        {t("toCourse")}
      </Link>
    </main>
  );
}
