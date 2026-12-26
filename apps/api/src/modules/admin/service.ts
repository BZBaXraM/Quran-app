import { unlink } from "node:fs/promises";
import { join } from "node:path";
import {
  type AdminAudioList,
  type AdminAyah,
  type AdminLesson,
  type AdminLessonList,
  type AdminOverrideList,
  type LessonInput,
  MAX_AUDIO_BYTES,
  type OverrideInput,
  type SavedResponse,
} from "@oxu/shared";
import { toSimple, transliterateAyah } from "@oxu/translit";
import type { Db } from "../../db/client";
import { ApiError } from "../../middleware/error";
import type { Revalidate } from "../../revalidate";
import { createResolver, lessonRefs } from "../lessons/resolve";
import { audioKeys } from "../lessons/syllable";
import { findProblem } from "../lessons/validate";
import { listLetters } from "../letters/repo";
import { isMp3 } from "./mp3";
import * as repo from "./repo";

const missing = (what: string) => new ApiError(404, "NOT_FOUND", `${what} not found`);

export async function getLessons(db: Db): Promise<AdminLessonList> {
  return { lessons: await repo.listLessons(db) };
}

export async function getLesson(db: Db, slug: string): Promise<AdminLesson> {
  const lesson = await repo.findLesson(db, slug);
  if (!lesson) throw missing("Lesson");
  const { arabic } = await createResolver(db, lesson);
  const refs = [...new Set(lessonRefs(lesson).flatMap((ref) => ("word" in ref ? [ref.word] : [])))];
  const words = refs.map((ref) => {
    const { text, translit } = arabic({ word: ref });
    return { ref, text, translit };
  });
  return { lesson, words };
}

export async function updateLesson(db: Db, slug: string, input: LessonInput, now: Date) {
  if (!(await repo.findLesson(db, slug))) throw missing("Lesson");
  const problem = await findProblem(db, input);
  if (problem) throw new ApiError(400, "VALIDATION", "Lesson has a mistake", problem);
  await repo.updateLesson(db, slug, input, now);
  return getLesson(db, slug);
}

export async function getAudio(db: Db): Promise<AdminAudioList> {
  const assets = await repo.listAudio(db);
  return { assets: assets.map(({ key, path }) => ({ key, url: `/api/v1/audio/${path}` })) };
}

export async function saveAudio(
  db: Db,
  uploadDir: string,
  form: FormData,
  now: Date,
): Promise<AdminAudioList> {
  const key = form.get("key");
  const file = form.get("file");
  if (typeof key !== "string" || !audioKeys(await listLetters(db)).has(key)) {
    throw new ApiError(400, "VALIDATION", "Unknown audio key");
  }
  if (!(file instanceof Blob) || file.size > MAX_AUDIO_BYTES) {
    throw new ApiError(400, "VALIDATION", "File is missing or too large");
  }
  const bytes = await file.bytes();
  if (!isMp3(bytes)) throw new ApiError(400, "VALIDATION", "File is not an MP3");

  // Имя от клиента не используем. Новое имя у каждой загрузки, иначе браузер играл бы старую.
  const path = `${crypto.randomUUID()}.mp3`;
  await Bun.write(join(uploadDir, path), bytes);
  const old = await repo.saveAudio(db, key, path, now);
  if (old) await unlink(join(uploadDir, old)).catch(() => {});
  return getAudio(db);
}

export async function getOverrides(db: Db): Promise<AdminOverrideList> {
  return { overrides: await repo.listOverrides(db) };
}

export async function getAyah(db: Db, surah: number, number: number): Promise<AdminAyah> {
  const ayah = await repo.findAyah(db, surah, number);
  if (!ayah) throw missing("Ayah");
  return { ...ayah, words: await repo.listAyahWords(db, ayah.id) };
}

async function placeOf(db: Db, wordId: number) {
  const place = await repo.findWordPlace(db, wordId);
  if (!place) throw missing("Word");
  return place;
}

export async function setOverride(
  db: Db,
  revalidate: Revalidate,
  wordId: number,
  { translitFull, note }: OverrideInput,
  author: { authorId: string; now: Date },
): Promise<SavedResponse> {
  const { surah } = await placeOf(db, wordId);
  const { authorId, now: updatedAt } = author;
  await repo.saveOverride(
    db,
    { wordId, translitFull, note: note || null, authorId, updatedAt },
    { full: translitFull, simple: toSimple(translitFull) },
  );
  return { isPublished: await revalidate(surah) };
}

/** Возвращает слову транскрипцию, которую строит алгоритм. */
export async function removeOverride(
  db: Db,
  revalidate: Revalidate,
  wordId: number,
): Promise<SavedResponse> {
  const { ayahId, surah, ayah, position } = await placeOf(db, wordId);
  const texts = (await repo.listAyahWords(db, ayahId)).map((word) => word.text);
  const full = transliterateAyah(texts, { surah, ayah, mode: "full" })[position - 1];
  if (!full) throw new Error(`${surah}:${ayah}:${position}: пустая транскрипция`);
  await repo.deleteOverride(db, wordId, { full, simple: toSimple(full) });
  return { isPublished: await revalidate(surah) };
}

export async function setReviewed(
  db: Db,
  revalidate: Revalidate,
  ayahId: number,
  reviewed: boolean,
): Promise<SavedResponse> {
  const surah = await repo.setReviewed(db, ayahId, reviewed);
  if (surah === undefined) throw missing("Ayah");
  return { isPublished: await revalidate(surah) };
}
