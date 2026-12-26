import { settingsPatchSchema } from "@oxu/shared";
import { type RequestHandler, Router } from "express";
import type { Db } from "../../db/client";
import { userIdOf } from "../../middleware/session";
import { parseInput } from "../../middleware/validate";
import { getSettings, updateSettings } from "./service";

export function settingsRoutes(db: Db, requireUser: RequestHandler): Router {
  const router = Router();
  router.get("/settings", requireUser, async (_req, res) => {
    res.json(await getSettings(db, userIdOf(res)));
  });
  router.patch("/settings", requireUser, async (req, res) => {
    const patch = parseInput(settingsPatchSchema, req.body);
    res.json(await updateSettings(db, userIdOf(res), patch));
  });
  return router;
}
