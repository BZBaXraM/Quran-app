import { deleteAccountSchema } from "@oxu/shared";
import { fromNodeHeaders } from "better-auth/node";
import { type RequestHandler, Router } from "express";
import type { Auth } from "../../auth";
import { parseInput } from "../../middleware/validate";
import { deleteAccount } from "./service";

export function accountRoutes(auth: Auth, requireUser: RequestHandler): Router {
  const router = Router();
  router.delete("/account", requireUser, async (req, res) => {
    const { password } = parseInput(deleteAccountSchema, req.body);
    const cookies = await deleteAccount(auth, fromNodeHeaders(req.headers), password);
    res.status(204).set("Set-Cookie", cookies).end();
  });
  return router;
}
