import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ConfirmEmailForm } from "@/features/account/confirm-email";
import { safeNextPath } from "@/features/account/next-path";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  // В адресе токен: он не должен уйти на другой сайт в заголовке Referer.
  return { title: t("confirmTitle"), referrer: "no-referrer", robots: { index: false } };
}

export default async function Page({ searchParams }: PageProps<"/email-tesdiq">) {
  const t = await getTranslations("account");
  const { token, next } = await searchParams;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 font-semibold text-2xl">{t("confirmTitle")}</h1>
      <ConfirmEmailForm token={typeof token === "string" ? token : ""} next={safeNextPath(next)} />
    </div>
  );
}
