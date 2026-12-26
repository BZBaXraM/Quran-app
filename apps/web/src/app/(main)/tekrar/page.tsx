import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ReviewPlayer } from "@/features/review/review-player";
import { fetchDue } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("review");
  return { title: t("title") };
}

export default async function ReviewPage() {
  const result = await fetchDue();
  if (result.status === "guest") redirect("/giris?next=/tekrar");
  if (result.status !== "ok") throw new Error(`Повторение недоступно: ${result.status}`);
  const t = await getTranslations("review");
  return (
    <>
      <h1 className="mb-6 font-semibold text-2xl">{t("title")}</h1>
      <ReviewPlayer cards={result.data.cards} />
    </>
  );
}
