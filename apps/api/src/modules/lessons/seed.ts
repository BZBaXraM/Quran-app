import { moduleFileSchema } from "@oxu/shared";
import type { Db } from "../../db/client";
import * as repo from "./repo";
import { findProblem } from "./validate";

const FILES = new URL("../../../../../data/lessons/", import.meta.url).pathname;

export async function readModules() {
  const paths = await Array.fromAsync(new Bun.Glob("*.json").scan({ cwd: FILES, absolute: true }));
  const modules = await Promise.all(
    paths.map(async (path) => moduleFileSchema.parse(await Bun.file(path).json())),
  );
  return modules.sort((a, b) => a.position - b.position);
}

/** Уроки, исправленные в админке, файл не перезаписывает. */
export async function seedLessons(db: Db) {
  const modules = await readModules();
  const lessons = modules.flatMap((module) => module.lessons);
  for (const lesson of lessons) {
    const found = await findProblem(db, lesson);
    if (found) throw new Error(`Урок ${lesson.slug}: ${JSON.stringify(found)}`);
  }
  await repo.saveModules(db, modules);
  return { modules: modules.length, lessons: lessons.length };
}
