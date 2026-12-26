import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { AccountSection } from "@/features/account/account-section";
import { SettingsForm } from "@/features/settings/settings-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings");
  return { title: t("title") };
}

export default function SettingsPage() {
  const t = useTranslations("settings");
  const home = useTranslations("home");
  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-semibold text-2xl">{t("title")}</h1>
      <SettingsForm />
      <section>
        <h2 className="mb-3 font-semibold text-lg">{t("account")}</h2>
        <AccountSection />
      </section>
      <Link href="/haqqinda" className="inline-flex min-h-11 items-center text-muted underline">
        {home("about")}
      </Link>
    </div>
  );
}
