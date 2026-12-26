import { readingPositionSchema } from "@oxu/shared";
import { type RequestHandler, Router } from "express";
import type { Db } from "../../db/client";
import { userIdOf } from "../../middleware/session";
import { parseInput } from "../../middleware/validate";
import { getPosition, savePosition } from "./service";

export function readingRoutes(db: Db, requireUser: RequestHandler): Router {
  const router = Router();
  router.get("/reading-position", requireUser, async (_req, res) => {
    res.json(await getPosition(db, userIdOf(res)));
  });
  router.put("/reading-position", requireUser, async (req, res) => {
    const { ayahId } = parseInput(readingPositionSchema, req.body);
    await savePosition(db, userIdOf(res), ayahId);
    res.status(204).end();
  });
  return router;
}
