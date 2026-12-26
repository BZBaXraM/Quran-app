import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CourseList } from "@/features/lesson/course-list";
import { fetchCourse } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("course");
  return { title: t("title") };
}

export default async function CoursePage() {
  const t = await getTranslations("course");
  const nav = await getTranslations("nav");
  const course = await fetchCourse();
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-semibold text-2xl">{t("title")}</h1>
        <Link href="/elifba" className="button">
          {nav("alphabet")}
        </Link>
      </div>
      <CourseList modules={course.status === "ok" ? course.data.modules : []} />
    </>
  );
}
