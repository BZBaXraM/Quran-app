import {
  type ArabicRef,
  type Attempt,
  type AttemptResponse,
  type CourseResponse,
  isCorrect,
  LESSON_PASS_PERCENT,
  type LessonResponse,
  PLACEMENT_PASS_PERCENT,
  type PlacementQuestion,
  type PlacementResponse,
  scoreOf,
} from "@oxu/shared";
import type { Db } from "../../db/client";
import { ApiError } from "../../middleware/error";
import { recordActivity } from "../progress/service";
import { addCards } from "../reviews/service";
import { lessonStatuses, moduleStatus } from "./access";
import { pickQuestions, type Question } from "./placement";
import * as repo from "./repo";
import { createResolver, type Resolver, toView } from "./resolve";

async function getLessonsWithStatus(db: Db, userId: string | undefined) {
  const [lessons, passed] = await Promise.all([
    repo.listLessons(db),
    userId ? repo.listPassedLessonIds(db, userId) : [],
  ]);
  const statuses = lessonStatuses(
    lessons.map((lesson) => lesson.id),
    passed,
  );
  return lessons.map((lesson, i) => ({ ...lesson, status: statuses[i] ?? "locked" }));
}

export async function getCourse(db: Db, userId: string | undefined): Promise<CourseResponse> {
  const lessons = await getLessonsWithStatus(db, userId);
  const byModule = Map.groupBy(lessons, (lesson) => lesson.moduleSlug);
  return {
    modules: [...byModule].map(([slug, items]) => ({
      slug,
      titleAz: items[0]?.moduleTitleAz ?? "",
      status: moduleStatus(items.map((item) => item.status)),
      lessons: items.map(({ slug, titleAz, status }) => ({ slug, titleAz, status })),
    })),
  };
}

/** Slug модулей, которые ученик прошёл целиком. */
export async function listPassedModules(db: Db, userId: string): Promise<string[]> {
  const { modules } = await getCourse(db, userId);
  return modules.filter((module) => module.status === "passed").map((module) => module.slug);
}

/** Урок, с которого ученику продолжать. null, если пройдены все. */
export async function getNextLesson(db: Db, userId: string) {
  const lessons = await getLessonsWithStatus(db, userId);
  const next = lessons.find((lesson) => lesson.status === "available");
  if (!next) return null;
  const { slug, titleAz, moduleTitleAz } = next;
  return { slug, titleAz, moduleTitleAz };
}

function assertOpen(isLocked: boolean, userId: string | undefined) {
  if (!isLocked) return;
  if (!userId) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
  throw new ApiError(403, "LESSON_LOCKED", "Previous lesson is not passed");
}

/** Урок, если он открыт этому человеку. Гостю открыт только первый. */
async function openLesson(db: Db, slug: string, userId: string | undefined) {
  const lessons = await getLessonsWithStatus(db, userId);
  const position = lessons.findIndex((lesson) => lesson.slug === slug);
  const lesson = lessons[position];
  if (!lesson) throw new ApiError(404, "NOT_FOUND", "Lesson not found");
  assertOpen(lesson.status === "locked", userId);
  const content = await repo.findContent(db, lesson.id);
  if (!content) throw new ApiError(404, "NOT_FOUND", "Lesson not found");
  return { ...lesson, ...content, next: lessons[position + 1] };
}

export async function getLesson(
  db: Db,
  slug: string,
  userId: string | undefined,
  audioBaseUrl: string | undefined,
): Promise<LessonResponse> {
  const { titleAz, intro, exercises } = await openLesson(db, slug, userId);
  const resolver = await createResolver(db, { exercises, intro }, audioBaseUrl);
  return {
    slug,
    titleAz,
    intro: intro.map((card) => ({ ...card, examples: card.examples.map(resolver.arabic) })),
    exercises: exercises.flatMap((exercise, i) => {
      const view = toView(exercise, resolver);
      return view ? [{ key: String(i), exercise: view }] : [];
    }),
  };
}

export async function submitAttempt(
  db: Db,
  slug: string,
  userId: string,
  { id, answers }: Attempt,
  now: Date,
): Promise<AttemptResponse> {
  const lesson = await openLesson(db, slug, userId);
  const resolver = await createResolver(db, lesson);
  const results = lesson.exercises.map((exercise, i) =>
    toView(exercise, resolver) ? isCorrect(exercise, answers[String(i)]) : null,
  );
  const score = scoreOf(results);
  const passed = score >= LESSON_PASS_PERCENT;
  const saved = await repo.saveAttempt(db, {
    id,
    userId,
    lessonId: lesson.id,
    answers,
    score,
    passed,
  });
  if (!saved) throw new ApiError(400, "VALIDATION", "Attempt id is already used");
  // Повторная отправка той же попытки доделает то, что не успело сохраниться.
  if (saved.passed) await addCards(db, userId, lesson.items, now);
  await recordActivity(db, userId, now);
  const { next } = lesson;
  const isNextOpen = next && (saved.passed || next.status !== "locked");
  return { ...saved, nextLesson: isNextOpen ? { slug: next.slug, titleAz: next.titleAz } : null };
}

async function openPlacement(db: Db, moduleSlug: string, userId: string, id: string) {
  const all = await getLessonsWithStatus(db, userId);
  const lessons = all.filter((lesson) => lesson.moduleSlug === moduleSlug);
  if (lessons.length === 0) throw new ApiError(404, "NOT_FOUND", "Module not found");
  assertOpen(moduleStatus(lessons.map((lesson) => lesson.status)) === "locked", userId);
  const lessonIds = lessons.map((lesson) => lesson.id);
  const questions = pickQuestions(await repo.listModuleExercises(db, lessonIds), id);
  const next = all.slice(all.findIndex((l) => l.id === lessonIds.at(-1)) + 1)[0];
  return { lessons, questions, next };
}

function withoutAnswer(question: Question, { arabic, label }: Resolver): PlacementQuestion {
  // Аудио и транскрипция рядом с вариантом подсказали бы ответ.
  const plain = (ref: ArabicRef) => ({ text: arabic(ref).text, translit: "", audio: null });
  switch (question.type) {
    case "see_choose_translit": {
      const { type, prompt, options } = question;
      return { type, prompt: plain(prompt), options: options.map(label) };
    }
    case "translit_choose_arabic": {
      const { type, prompt, options } = question;
      return { type, prompt: label(prompt), options: options.map(plain) };
    }
    case "choose_rule": {
      const { type, prompt, options } = question;
      return { type, prompt: plain(prompt), options };
    }
  }
}

export async function getPlacement(
  db: Db,
  moduleSlug: string,
  userId: string,
  id: string,
): Promise<PlacementResponse> {
  const { lessons, questions } = await openPlacement(db, moduleSlug, userId, id);
  const resolver = await createResolver(db, { exercises: questions });
  return {
    titleAz: lessons[0]?.moduleTitleAz ?? "",
    questions: questions.map((question, i) => ({
      key: String(i),
      exercise: withoutAnswer(question, resolver),
    })),
  };
}

/** Сданный тест записывает пройденными все уроки модуля, которые ещё не пройдены. */
export async function submitPlacement(
  db: Db,
  moduleSlug: string,
  userId: string,
  { id, answers }: Attempt,
  now: Date,
): Promise<AttemptResponse> {
  const { lessons, questions, next } = await openPlacement(db, moduleSlug, userId, id);
  const score = scoreOf(questions.map((q, i) => isCorrect(q, answers[String(i)])));
  const passed = score >= PLACEMENT_PASS_PERCENT;
  if (passed) {
    const remaining = lessons.filter((lesson) => lesson.status !== "passed");
    await repo.saveAttempts(
      db,
      remaining.map((lesson) => ({
        id: crypto.randomUUID(),
        userId,
        lessonId: lesson.id,
        answers: { placement: id },
        score,
        passed,
      })),
    );
  }
  await recordActivity(db, userId, now);
  return {
    score,
    passed,
    nextLesson: passed && next ? { slug: next.slug, titleAz: next.titleAz } : null,
  };
}
