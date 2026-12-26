import { declineOfferSchema } from "@oxu/shared";
import { type RequestHandler, Router } from "express";
import type { Db } from "../../db/client";
import { userIdOf } from "../../middleware/session";
import { parseInput } from "../../middleware/validate";
import { declineOffer, getDashboard } from "./service";

export function dashboardRoutes(db: Db, requireUser: RequestHandler, now: () => Date): Router {
  const router = Router();
  router.get("/dashboard", requireUser, async (_req, res) => {
    res.json(await getDashboard(db, userIdOf(res), now()));
  });
  router.post("/dashboard/declined-offer", requireUser, async (req, res) => {
    const { offer } = parseInput(declineOfferSchema, req.body);
    await declineOffer(db, userIdOf(res), offer);
    res.status(204).end();
  });
  return router;
}
