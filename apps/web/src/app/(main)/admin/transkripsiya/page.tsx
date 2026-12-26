import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Arabic } from "@/components/arabic";
import { adminData } from "@/features/admin/guard";
import { TranslitEditor } from "@/features/admin/translit-editor";
import { fetchAdminAyah, fetchOverrides } from "@/lib/api";

const PATH = "/admin/transkripsiya";
/** Начальный список на ручную проверку, раздел 5.4 ТЗ. */
const TO_CHECK = ["11:41", "12:11", "22:15", "22:29", "25:49", "38:13", "41:44", "75:40"];

const ayahHref = (ref: string) => `${PATH}?ayah=${ref.split(":").slice(0, 2).join(":")}`;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("translitTitle") };
}

export default async function AdminTranslitPage({
  searchParams,
}: PageProps<"/admin/transkripsiya">) {
  const { overrides } = adminData(await fetchOverrides(), PATH);
  const { ayah } = await searchParams;
  const [, surah, number] = String(ayah ?? "").match(/^\s*(\d{1,3}):(\d{1,3})\s*$/) ?? [];
  const found = surah && number ? await fetchAdminAyah(surah, number) : undefined;
  const t = await getTranslations("admin");
  return (
    <>
      <Link href="/admin" className="inline-flex min-h-11 items-center underline">
        ← {t("title")}
      </Link>
      <h1 className="mb-4 font-semibold text-2xl">{t("translitTitle")}</h1>
      <form className="mb-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-muted text-sm">{t("ayah")}</span>
          <input
            name="ayah"
            className="field w-32"
            defaultValue={ayah}
            placeholder="11:41"
            required
          />
        </label>
        <button type="submit" className="button">
          {t("open")}
        </button>
      </form>
      {ayah !== undefined && found?.status !== "ok" && (
        <p role="alert" className="text-danger">
          {t("ayahMissing")}
        </p>
      )}
      {found?.status === "ok" && <TranslitEditor key={found.data.id} ayah={found.data} />}

      <h2 className="mt-8 mb-2 font-semibold text-lg">{t("toCheck")}</h2>
      <ul className="flex flex-wrap gap-2">
        {TO_CHECK.map((ref) => (
          <li key={ref}>
            <Link className="button" href={ayahHref(ref)}>
              {ref}
            </Link>
          </li>
        ))}
      </ul>
      <h2 className="mt-8 mb-2 font-semibold text-lg">{t("overrides")}</h2>
      {overrides.length === 0 && <p className="text-muted">{t("noOverrides")}</p>}
      <ul className="flex flex-col gap-2">
        {overrides.map((word) => (
          <li key={word.wordId}>
            <Link
              href={ayahHref(word.ref)}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4"
            >
              <span className="text-muted text-sm">{word.ref}</span>
              <Arabic>{word.text}</Arabic>
              <span>{word.translitFull}</span>
              <span className="text-muted text-sm">{word.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
