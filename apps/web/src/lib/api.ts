import {
  letterListResponseSchema,
  type SurahResponse,
  surahListResponseSchema,
  surahResponseSchema,
} from "@oxu/shared";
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
