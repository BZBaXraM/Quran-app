import type { HealthResponse } from "@oxu/shared";
import type { Db } from "../../db/client";
import { logger } from "../../logger";
import { pingDb } from "./repo";

export async function getHealth(db: Db): Promise<HealthResponse> {
  try {
    await pingDb(db);
    return { status: "ok", db: "ok" };
  } catch (err) {
    logger.error({ err }, "database is unavailable");
    return { status: "error", db: "error" };
  }
}
