import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LockedLesson } from "@/features/lesson/locked";
import { PlacementPlayer } from "@/features/lesson/placement-player";
import { fetchPlacement } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("course");
  return { title: t("placement") };
}

export default async function PlacementPage({ params }: PageProps<"/kurs/test/[module]">) {
  const { module } = await params;
  const id = crypto.randomUUID();
  const result = await fetchPlacement(module, id);
  if (result.status === "missing") notFound();
  if (result.status === "guest") {
    redirect(`/giris?next=${encodeURIComponent(`/kurs/test/${module}`)}`);
  }
  if (result.status === "locked") return <LockedLesson />;
  return <PlacementPlayer key={id} id={id} module={module} placement={result.data} />;
}
