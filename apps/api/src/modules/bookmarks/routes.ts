import { ayahIdSchema } from "@oxu/shared";
import { type RequestHandler, Router } from "express";
import type { Db } from "../../db/client";
import { userIdOf } from "../../middleware/session";
import { parseInput } from "../../middleware/validate";
import { addBookmark, getBookmarks, removeBookmark } from "./service";

export function bookmarkRoutes(db: Db, requireUser: RequestHandler): Router {
  const router = Router();
  router.get("/bookmarks", requireUser, async (_req, res) => {
    res.json(await getBookmarks(db, userIdOf(res)));
  });
  router.put("/bookmarks/:ayahId", requireUser, async (req, res) => {
    await addBookmark(db, userIdOf(res), parseInput(ayahIdSchema, req.params.ayahId));
    res.status(204).end();
  });
  router.delete("/bookmarks/:ayahId", requireUser, async (req, res) => {
    await removeBookmark(db, userIdOf(res), parseInput(ayahIdSchema, req.params.ayahId));
    res.status(204).end();
  });
  return router;
}
