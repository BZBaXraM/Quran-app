import { deleteAccountSchema, type SessionResponse } from "@oxu/shared";
import { fromNodeHeaders } from "better-auth/node";
import { type RequestHandler, Router } from "express";
import type { Auth } from "../../auth";
import type { Db } from "../../db/client";
import { maybeUserIdOf } from "../../middleware/session";
import { parseInput } from "../../middleware/validate";
import { findUser } from "./repo";
import { deleteAccount } from "./service";

type Options = { requireUser: RequestHandler; optionalUser: RequestHandler };

export function accountRoutes(db: Db, auth: Auth, options: Options): Router {
  const { requireUser, optionalUser } = options;
  const router = Router();
  router.get("/session", optionalUser, async (_req, res) => {
    const userId = maybeUserIdOf(res);
    const body: SessionResponse = { user: userId ? await findUser(db, userId) : null };
    res.json(body);
  });
  router.delete("/account", requireUser, async (req, res) => {
    const { password } = parseInput(deleteAccountSchema, req.body);
    const cookies = await deleteAccount(auth, fromNodeHeaders(req.headers), password);
    res.status(204).set("Set-Cookie", cookies).end();
  });
  return router;
}
