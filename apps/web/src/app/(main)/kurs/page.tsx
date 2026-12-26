import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CourseList } from "@/features/lesson/course-list";
import { fetchCourse } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("course");
  return { title: t("title") };
}

export default async function CoursePage() {
  const t = await getTranslations("course");
  const course = await fetchCourse();
  return (
    <>
      <h1 className="mb-6 font-semibold text-2xl">{t("title")}</h1>
      <CourseList modules={course.status === "ok" ? course.data.modules : []} />
    </>
  );
}
