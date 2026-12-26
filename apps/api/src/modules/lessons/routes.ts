import { attemptSchema, placementIdSchema } from "@oxu/shared";
import { type RequestHandler, Router } from "express";
import type { Db } from "../../db/client";
import { maybeUserIdOf, userIdOf } from "../../middleware/session";
import { parseInput } from "../../middleware/validate";
import { getCourse, getLesson, getPlacement, submitAttempt, submitPlacement } from "./service";

type Options = {
  requireUser: RequestHandler;
  optionalUser: RequestHandler;
  audioBaseUrl: string | undefined;
  now: () => Date;
};

export function lessonRoutes(db: Db, options: Options): Router {
  const { requireUser, optionalUser, audioBaseUrl, now } = options;
  const router = Router();
  router.get("/course", optionalUser, async (_req, res) => {
    res.json(await getCourse(db, maybeUserIdOf(res)));
  });
  router.get("/lessons/:slug", optionalUser, async (req, res) => {
    const slug = String(req.params.slug);
    res.json(await getLesson(db, slug, maybeUserIdOf(res), audioBaseUrl));
  });
  router.post("/lessons/:slug/attempts", requireUser, async (req, res) => {
    const attempt = parseInput(attemptSchema, req.body);
    res.json(await submitAttempt(db, String(req.params.slug), userIdOf(res), attempt, now()));
  });
  router.get("/modules/:slug/placement", requireUser, async (req, res) => {
    const id = parseInput(placementIdSchema, req.query.id);
    res.json(await getPlacement(db, String(req.params.slug), userIdOf(res), id));
  });
  router.post("/modules/:slug/placement", requireUser, async (req, res) => {
    const attempt = parseInput(attemptSchema, req.body);
    res.json(await submitPlacement(db, String(req.params.slug), userIdOf(res), attempt, now()));
  });
  return router;
}
