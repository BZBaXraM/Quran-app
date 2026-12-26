import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NewPasswordForm, RequestResetForm } from "@/features/account/entry-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  // В адресе токен: он не должен уйти на другой сайт в заголовке Referer.
  return { title: t("resetTitle"), referrer: "no-referrer", robots: { index: false } };
}

export default async function Page({ searchParams }: PageProps<"/sifre-berpa">) {
  const t = await getTranslations("account");
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 font-semibold text-2xl">{t("resetTitle")}</h1>
      {typeof token === "string" ? (
        <NewPasswordForm token={token} />
      ) : (
        <>
          <p className="mb-4 text-muted">{t("resetIntro")}</p>
          <RequestResetForm />
        </>
      )}
    </div>
  );
}
