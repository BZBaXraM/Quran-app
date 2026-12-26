import { type RequestHandler, Router } from "express";
import type { Db } from "../../db/client";
import { userIdOf } from "../../middleware/session";
import { getDashboard } from "./service";

export function dashboardRoutes(db: Db, requireUser: RequestHandler, now: () => Date): Router {
  const router = Router();
  router.get("/dashboard", requireUser, async (_req, res) => {
    res.json(await getDashboard(db, userIdOf(res), now()));
  });
  return router;
}
