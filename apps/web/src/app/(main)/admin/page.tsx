import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { adminData } from "@/features/admin/guard";
import { fetchAdminLessons } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("title") };
}

export default async function AdminPage() {
  const { lessons } = adminData(await fetchAdminLessons(), "/admin");
  const t = await getTranslations("admin");
  const modules = Map.groupBy(lessons, (lesson) => lesson.moduleTitleAz);
  return (
    <>
      <h1 className="mb-4 font-semibold text-2xl">{t("title")}</h1>
      <p className="mb-8 flex flex-wrap gap-3">
        <Link className="button" href="/admin/transkripsiya">
          {t("translitTitle")}
        </Link>
        <Link className="button" href="/admin/ses">
          {t("audioTitle")}
        </Link>
      </p>
      {[...modules].map(([title, items]) => (
        <section key={title} className="mb-6">
          <h2 className="mb-2 font-semibold text-lg">{title}</h2>
          <ul className="flex flex-col gap-2">
            {items.map((lesson) => (
              <li key={lesson.slug}>
                <Link
                  href={`/admin/dersler/${lesson.slug}`}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-2"
                >
                  {lesson.titleAz}
                  {lesson.isEdited && <span className="text-accent text-sm">{t("edited")}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
