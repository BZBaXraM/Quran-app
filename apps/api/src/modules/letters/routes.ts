import { Router } from "express";
import type { Db } from "../../db/client";
import { setPublicCache } from "../../middleware/cache";
import { getLetters } from "./service";

export function letterRoutes(db: Db): Router {
  const router = Router();
  router.get("/letters", async (_req, res) => {
    const body = await getLetters(db);
    setPublicCache(res).json(body);
  });
  return router;
}
