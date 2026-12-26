import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LessonPlayer } from "@/features/lesson/lesson-player";
import { LockedLesson } from "@/features/lesson/locked";
import { fetchLesson } from "@/lib/api";

export async function generateMetadata({ params }: PageProps<"/kurs/[lesson]">): Promise<Metadata> {
  const result = await fetchLesson((await params).lesson);
  return result.status === "ok" ? { title: result.data.titleAz } : {};
}

export default async function LessonPage({ params }: PageProps<"/kurs/[lesson]">) {
  const { lesson } = await params;
  const result = await fetchLesson(lesson);
  if (result.status === "missing") notFound();
  if (result.status === "guest") redirect(`/giris?next=${encodeURIComponent(`/kurs/${lesson}`)}`);
  if (result.status === "locked") return <LockedLesson />;
  return <LessonPlayer key={lesson} lesson={result.data} />;
}
