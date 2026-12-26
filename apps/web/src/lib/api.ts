import {
  adminAudioListSchema,
  adminAyahSchema,
  adminLessonListSchema,
  adminLessonSchema,
  adminOverrideListSchema,
  courseResponseSchema,
  dashboardResponseSchema,
  dueResponseSchema,
  lessonResponseSchema,
  letterListResponseSchema,
  placementResponseSchema,
  type SurahResponse,
  sessionResponseSchema,
  surahListResponseSchema,
  surahResponseSchema,
} from "@oxu/shared";
import { headers } from "next/headers";
import { cache } from "react";
import "server-only";
import type { z } from "zod";

const API_URL = process.env.API_INTERNAL_URL || "http://localhost:4000";

/** Запрос с сервера Next.js прямо в Express. null, если такого адреса нет. */
async function get<T extends z.ZodType>(path: string, schema: T, tag: string) {
  const res = await fetch(`${API_URL}/api/v1${path}`, { next: { revalidate: 3600, tags: [tag] } });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`API ${path}: ${res.status}`);
  return schema.parse(await res.json()) as z.output<T>;
}

export async function fetchSurahs() {
  return (await get("/surahs", surahListResponseSchema, "surahs"))?.surahs ?? [];
}

/** cache: страница и её метаданные делят один разбор ответа. */
export const fetchSurah = cache(
  (id: string): Promise<SurahResponse | null> =>
    /^[1-9]\d{0,2}$/.test(id)
      ? get(`/surahs/${id}`, surahResponseSchema, `surah-${id}`)
      : Promise.resolve(null),
);

export async function fetchLetters() {
  return (await get("/letters", letterListResponseSchema, "letters"))?.letters ?? [];
}

/** Запрос от имени посетителя: передаём его cookie и ничего не кешируем. */
async function getPersonal<T extends z.ZodType>(path: string, schema: T) {
  const cookie = (await headers()).get("cookie") ?? "";
  const res = await fetch(`${API_URL}/api/v1${path}`, { headers: { cookie }, cache: "no-store" });
  if (res.status === 401) return { status: "guest" as const };
  if (res.status === 403) return { status: "locked" as const };
  if (res.status === 404 || res.status === 400) return { status: "missing" as const };
  if (!res.ok) throw new Error(`API ${path}: ${res.status}`);
  return { status: "ok" as const, data: schema.parse(await res.json()) as z.output<T> };
}

/** Вошёл ли посетитель. Если API не ответил, показываем страницу для гостя. */
export async function hasSession(): Promise<boolean> {
  const session = await getPersonal("/session", sessionResponseSchema).catch(() => null);
  return session?.status === "ok" && session.data.user !== null;
}

export const fetchDashboard = () => getPersonal("/dashboard", dashboardResponseSchema);

export const fetchDue = () => getPersonal("/reviews/due", dueResponseSchema);

export const fetchCourse = () => getPersonal("/course", courseResponseSchema);

/** cache: страница и её метаданные делят один ответ. */
export const fetchLesson = cache((slug: string) =>
  getPersonal(`/lessons/${encodeURIComponent(slug)}`, lessonResponseSchema),
);

export const fetchPlacement = (module: string, id: string) =>
  getPersonal(`/modules/${encodeURIComponent(module)}/placement?id=${id}`, placementResponseSchema);

export const fetchAdminLessons = () => getPersonal("/admin/lessons", adminLessonListSchema);

export const fetchAdminLesson = (slug: string) =>
  getPersonal(`/admin/lessons/${encodeURIComponent(slug)}`, adminLessonSchema);

export const fetchAdminAudio = () => getPersonal("/admin/audio", adminAudioListSchema);

export const fetchOverrides = () => getPersonal("/admin/translit", adminOverrideListSchema);

export const fetchAdminAyah = (surah: string, ayah: string) =>
  getPersonal(`/admin/translit/${surah}/${ayah}`, adminAyahSchema);
