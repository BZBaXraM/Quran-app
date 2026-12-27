import { ayahIdSchema, surahIdSchema } from "@oxu/shared";
import { Router } from "express";
import type { Db } from "../../db/client";
import { setPublicCache } from "../../middleware/cache";
import { parseInput } from "../../middleware/validate";
import { getSurah, getSurahs, getTafsir } from "./service";

export function quranRoutes(db: Db, audioBaseUrl: string | undefined): Router {
  const router = Router();
  router.get("/surahs", async (_req, res) => {
    const body = await getSurahs(db);
    setPublicCache(res).json(body);
  });
  router.get("/surahs/:id", async (req, res) => {
    const id = parseInput(surahIdSchema, req.params.id);
    const body = await getSurah(db, id, audioBaseUrl);
    setPublicCache(res).json(body);
  });
  router.get("/ayahs/:id/tafsir", async (req, res) => {
    const id = parseInput(ayahIdSchema, req.params.id);
    const body = await getTafsir(db, id);
    setPublicCache(res).json(body);
  });
  return router;
}
