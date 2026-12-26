import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { adminData } from "@/features/admin/guard";
import { LessonEditor } from "@/features/admin/lesson-editor";
import { fetchAdminLesson } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("lesson") };
}

export default async function AdminLessonPage({ params }: PageProps<"/admin/dersler/[slug]">) {
  const { slug } = await params;
  const data = adminData(await fetchAdminLesson(slug), `/admin/dersler/${slug}`);
  const t = await getTranslations("admin");
  return (
    <>
      <Link href="/admin" className="inline-flex min-h-11 items-center underline">
        ← {t("title")}
      </Link>
      <h1 className="mb-4 font-semibold text-2xl">{t("lesson")}</h1>
      <LessonEditor initial={data} />
    </>
  );
}
