import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignUpForm } from "@/features/account/entry-forms";
import { safeNextPath } from "@/features/account/next-path";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("signUp") };
}

export default async function Page({ searchParams }: PageProps<"/qeydiyyat">) {
  const t = await getTranslations("account");
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 font-semibold text-2xl">{t("signUp")}</h1>
      <SignUpForm next={safeNextPath(next)} />
    </div>
  );
}
