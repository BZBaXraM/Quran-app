import { fromNodeHeaders } from "better-auth/node";
import type { Request, RequestHandler, Response } from "express";
import type { Auth } from "../auth";
import { ApiError } from "./error";

async function findUserId(auth: Auth, req: Request): Promise<string | undefined> {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
    // Продлевает сессию только /api/auth/get-session: он же обновляет срок cookie.
    query: { disableRefresh: true },
  });
  return session?.user.id;
}

/** Пропускает только вошедших. Личные ответы не кешируются. */
export function requireUser(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    const userId = await findUserId(auth, req);
    if (!userId) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
    res.locals.userId = userId;
    res.set("Cache-Control", "no-store");
    next();
  };
}

/** Гостя пропускает без userId: для адресов, где ученик видит больше гостя. */
export function optionalUser(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    res.locals.userId = await findUserId(auth, req);
    res.set("Cache-Control", "no-store");
    next();
  };
}

export function maybeUserIdOf(res: Response): string | undefined {
  const { userId } = res.locals;
  return typeof userId === "string" ? userId : undefined;
}

/** Единственный источник userId для запросов к личным данным: тело и адрес не читаются. */
export function userIdOf(res: Response): string {
  const { userId } = res.locals;
  if (typeof userId !== "string") throw new Error("requireUser не подключён");
  return userId;
}
