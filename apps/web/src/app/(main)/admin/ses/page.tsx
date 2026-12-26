import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AudioManager } from "@/features/admin/audio-manager";
import { adminData } from "@/features/admin/guard";
import { fetchAdminAudio, fetchLetters } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("audioTitle") };
}

export default async function AdminAudioPage() {
  const { assets } = adminData(await fetchAdminAudio(), "/admin/ses");
  const t = await getTranslations("admin");
  return (
    <>
      <Link href="/admin" className="inline-flex min-h-11 items-center underline">
        ← {t("title")}
      </Link>
      <h1 className="font-semibold text-2xl">{t("audioTitle")}</h1>
      <p className="my-3">{t("audioRules")}</p>
      <AudioManager letters={await fetchLetters()} initial={assets} />
    </>
  );
}
