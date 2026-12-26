import { Router } from "express";
import type { Db } from "../../db/client";
import { getHealth } from "./service";

export function healthRoutes(db: Db): Router {
  const router = Router();
  router.get("/health", async (_req, res) => {
    const health = await getHealth(db);
    res
      .status(health.status === "ok" ? 200 : 503)
      .set("Cache-Control", "no-store")
      .json(health);
  });
  return router;
}
