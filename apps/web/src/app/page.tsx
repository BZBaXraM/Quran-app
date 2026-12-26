import { APP_NAME } from "@oxu/shared";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Arabic } from "@/components/arabic";
import { Icon } from "@/components/icons";
import { hasSession } from "@/lib/api";

export default async function HomePage() {
  if (await hasSession()) redirect("/panel");
  const t = await getTranslations("home");
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6 py-12">
      <p className="font-semibold text-accent">{APP_NAME}</p>
      <h1 className="font-semibold text-3xl leading-tight">{t("title")}</h1>
      <p className="text-lg text-muted">{t("description")}</p>
      <p className="mt-4 flex flex-wrap items-center gap-3">
        <Link href="/kurs" className="button-primary">
          {t("start")}
        </Link>
        <Link href="/quran" className="button">
          {t("read")}
        </Link>
        <Link href="/elifba" className="button">
          {t("alphabet")}
        </Link>
      </p>
      <section className="mt-4 rounded-xl border border-line bg-surface p-4">
        <h2 className="font-semibold">{t("sampleTitle")}</h2>
        <p className="text-muted">{t("sampleText")}</p>
        <div className="flex items-center justify-center gap-6 [--arabic-size:3.5rem]">
          <Arabic>ب</Arabic>
          <span className="flex items-center gap-1 text-accent text-xl">
            <Icon name="check" /> bə
          </span>
        </div>
      </section>
      <p>
        <Link href="/haqqinda" className="inline-flex min-h-11 items-center text-muted underline">
          {t("about")}
        </Link>
      </p>
    </main>
  );
}
