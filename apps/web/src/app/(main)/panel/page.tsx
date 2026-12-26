import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { TranslitOffer } from "@/features/panel/translit-offer";
import { placeHref } from "@/features/quran/position";
import { fetchDashboard } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("panel");
  return { title: t("title") };
}

export default async function PanelPage() {
  const result = await fetchDashboard();
  if (result.status === "guest") redirect("/giris?next=/panel");
  if (result.status !== "ok") throw new Error(`Панель недоступна: ${result.status}`);
  const t = await getTranslations("panel");
  const places = await getTranslations("places");
  const { nextLesson, dueCount, streak, position, translitOffer } = result.data;
  const streakHint = streak.isTodayDone
    ? "streakDone"
    : streak.days > 0
      ? "streakKeep"
      : "streakStart";

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-semibold text-2xl">{t("title")}</h1>
      {translitOffer && <TranslitOffer key={translitOffer} offer={translitOffer} />}
      <Card title={t("nextLesson")} href={nextLesson && `/kurs/${nextLesson.slug}`} isMain>
        {nextLesson ? `${nextLesson.moduleTitleAz}: ${nextLesson.titleAz}` : t("allDone")}
      </Card>
      <Card title={t("due")} href={dueCount > 0 ? "/tekrar" : null}>
        {dueCount > 0 ? t("dueCount", { count: dueCount }) : t("noDue")}
      </Card>
      <Card title={t("streak")} href={null}>
        {t("streakDays", { count: streak.days })}
        <span className="block font-normal text-base text-muted">{t(streakHint)}</span>
      </Card>
      <Card title={t("position")} href={position && placeHref(position)}>
        {position
          ? places("place", { surah: position.surahNameAz, number: position.number })
          : t("noPosition")}
      </Card>
      <p className="flex flex-wrap gap-3">
        <Link href="/elifba" className="button">
          {t("alphabet")}
        </Link>
        <Link href="/parametrler" className="button">
          {t("settings")}
        </Link>
      </p>
    </div>
  );
}

type CardProps = { title: string; href: string | null; isMain?: boolean; children: ReactNode };

/** Плитка панели. Без адреса это просто сведения. */
function Card({ title, href, isMain = false, children }: CardProps) {
  const content = (
    <>
      <span className="block text-muted text-sm">{title}</span>
      <span className="block font-semibold text-lg">{children}</span>
    </>
  );
  const className = `rounded-xl border bg-surface p-4 ${isMain ? "border-accent" : "border-line"}`;
  if (!href) return <div className={className}>{content}</div>;
  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}
