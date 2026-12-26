import {
  lessonInputSchema,
  MAX_AUDIO_BYTES,
  overrideSchema,
  reviewedSchema,
  wordIdSchema,
} from "@oxu/shared";
import express, { type Request, type RequestHandler, Router } from "express";
import type { Db } from "../../db/client";
import { ApiError } from "../../middleware/error";
import { userIdOf } from "../../middleware/session";
import { parseInput } from "../../middleware/validate";
import type { Revalidate } from "../../revalidate";
import * as service from "./service";

type Options = {
  requireAdmin: RequestHandler;
  uploadDir: string;
  revalidate: Revalidate;
  now: () => Date;
};

/** Сверх самого файла: поле key и разделители формы. */
const FORM_OVERHEAD_BYTES = 10 * 1024;
const readForm = express.raw({
  type: "multipart/form-data",
  limit: MAX_AUDIO_BYTES + FORM_OVERHEAD_BYTES,
});

/** Форму разбирает Bun, отдельная библиотека не нужна. */
async function parseForm(req: Request): Promise<FormData> {
  const headers = { "Content-Type": req.headers["content-type"] ?? "" };
  try {
    return (await new Response(req.body, { headers }).formData()) as FormData;
  } catch {
    throw new ApiError(400, "VALIDATION", "Malformed form");
  }
}

export function adminRoutes(db: Db, options: Options): Router {
  const { requireAdmin, uploadDir, revalidate, now } = options;
  const admin = Router();
  admin.get("/lessons", async (_req, res) => {
    res.json(await service.getLessons(db));
  });
  admin.get("/lessons/:slug", async (req, res) => {
    res.json(await service.getLesson(db, req.params.slug));
  });
  admin.put("/lessons/:slug", async (req, res) => {
    const input = parseInput(lessonInputSchema, req.body);
    res.json(await service.updateLesson(db, req.params.slug, input, now()));
  });
  admin.get("/audio", async (_req, res) => {
    res.json(await service.getAudio(db));
  });
  admin.post("/audio", readForm, async (req, res) => {
    res.json(await service.saveAudio(db, uploadDir, await parseForm(req), now()));
  });
  admin.get("/translit", async (_req, res) => {
    res.json(await service.getOverrides(db));
  });
  admin.get("/translit/:surah/:ayah", async (req, res) => {
    const surah = parseInput(wordIdSchema.max(114), req.params.surah);
    const ayah = parseInput(wordIdSchema.max(286), req.params.ayah);
    res.json(await service.getAyah(db, surah, ayah));
  });
  admin.put("/translit/:wordId", async (req, res) => {
    const wordId = parseInput(wordIdSchema, req.params.wordId);
    const input = parseInput(overrideSchema, req.body);
    const author = { authorId: userIdOf(res), now: now() };
    res.json(await service.setOverride(db, revalidate, wordId, input, author));
  });
  admin.delete("/translit/:wordId", async (req, res) => {
    const wordId = parseInput(wordIdSchema, req.params.wordId);
    res.json(await service.removeOverride(db, revalidate, wordId));
  });
  admin.put("/ayahs/:ayahId/reviewed", async (req, res) => {
    const ayahId = parseInput(wordIdSchema, req.params.ayahId);
    const { reviewed } = parseInput(reviewedSchema, req.body);
    res.json(await service.setReviewed(db, revalidate, ayahId, reviewed));
  });
  // Проверка роли стоит на всём /admin, поэтому новый адрес нельзя забыть закрыть.
  return Router().use("/admin", requireAdmin, admin);
}
