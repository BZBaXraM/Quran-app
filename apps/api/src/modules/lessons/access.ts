import type { LessonStatus } from "@oxu/shared";

/** Урок открыт, если пройден предыдущий по порядку курса. Пройденный остаётся открытым. */
export function lessonStatuses(lessonIds: number[], passedIds: number[]): LessonStatus[] {
  const passed = new Set(passedIds);
  return lessonIds.map((id, i) => {
    if (passed.has(id)) return "passed";
    const previous = lessonIds[i - 1];
    return previous === undefined || passed.has(previous) ? "available" : "locked";
  });
}

/** Модуль пройден, если пройдены все его уроки, и закрыт, если закрыты все. */
export function moduleStatus(statuses: LessonStatus[]): LessonStatus {
  if (statuses.every((status) => status === "passed")) return "passed";
  return statuses.every((status) => status === "locked") ? "locked" : "available";
}
