import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignInForm } from "@/features/account/entry-forms";
import { safeNextPath } from "@/features/account/next-path";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("signIn") };
}

export default async function Page({ searchParams }: PageProps<"/giris">) {
  const t = await getTranslations("account");
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 font-semibold text-2xl">{t("signIn")}</h1>
      <SignInForm next={safeNextPath(next)} />
    </div>
  );
}
