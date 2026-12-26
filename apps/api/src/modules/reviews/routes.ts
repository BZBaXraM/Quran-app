import { cardIdSchema, reviewSchema } from "@oxu/shared";
import { type RequestHandler, Router } from "express";
import type { Db } from "../../db/client";
import { userIdOf } from "../../middleware/session";
import { parseInput } from "../../middleware/validate";
import { getDue, reviewCard } from "./service";

type Options = {
  requireUser: RequestHandler;
  audioBaseUrl: string | undefined;
  now: () => Date;
};

export function reviewRoutes(db: Db, { requireUser, audioBaseUrl, now }: Options): Router {
  const router = Router();
  router.get("/reviews/due", requireUser, async (_req, res) => {
    res.json(await getDue(db, userIdOf(res), now(), audioBaseUrl));
  });
  router.post("/reviews/:cardId", requireUser, async (req, res) => {
    const cardId = parseInput(cardIdSchema, req.params.cardId);
    const review = parseInput(reviewSchema, req.body);
    res.json(await reviewCard(db, userIdOf(res), cardId, review, now()));
  });
  return router;
}
