import { fromNodeHeaders } from "better-auth/node";
import type { RequestHandler, Response } from "express";
import type { Auth } from "../auth";
import { ApiError } from "./error";

/** Пропускает только вошедших. Личные ответы не кешируются. */
export function requireUser(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      // Продлевает сессию только /api/auth/get-session: он же обновляет срок cookie.
      query: { disableRefresh: true },
    });
    if (!session) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
    res.locals.userId = session.user.id;
    res.set("Cache-Control", "no-store");
    next();
  };
}

/** Единственный источник userId для запросов к личным данным: тело и адрес не читаются. */
export function userIdOf(res: Response): string {
  const { userId } = res.locals;
  if (typeof userId !== "string") throw new Error("requireUser не подключён");
  return userId;
}
