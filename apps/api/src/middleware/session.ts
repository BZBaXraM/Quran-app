import { parseCookies } from "better-auth/cookies";
import type { Request, RequestHandler, Response } from "express";
import type { AccessTokens } from "../access-token";
import type { Db } from "../db/client";
import { findLiveRole } from "../modules/account/repo";
import { ApiError } from "./error";

/**
 * Проверяет access-токен без обращения к базе. Если его нет, а refresh-токен есть, ответ
 * TOKEN_EXPIRED просит клиента обновить токены и повторить запрос: молча считать такого ученика
 * гостем нельзя.
 */
async function readToken(access: AccessTokens, req: Request) {
  const cookies = parseCookies(req.headers.cookie ?? "");
  const token = cookies.get(access.accessCookie);
  const claims = token ? await access.verify(token) : null;
  if (!claims && (token || cookies.has(access.refreshCookie))) {
    throw new ApiError(401, "TOKEN_EXPIRED", "Access token expired");
  }
  return claims;
}

async function signIn(access: AccessTokens, req: Request, res: Response) {
  const claims = await readToken(access, req);
  if (!claims) throw new ApiError(401, "UNAUTHORIZED", "Sign in required");
  res.locals.userId = claims.userId;
  res.set("Cache-Control", "no-store");
  return claims;
}

/** Пропускает только вошедших. Личные ответы не кешируются. */
export function requireUser(access: AccessTokens): RequestHandler {
  return async (req, res, next) => {
    await signIn(access, req, res);
    next();
  };
}

/** Роль и сессия читаются из базы при каждом запросе: снятая роль перестаёт действовать сразу. */
export function requireAdmin(access: AccessTokens, db: Db): RequestHandler {
  return async (req, res, next) => {
    const { sessionId } = await signIn(access, req, res);
    const role = await findLiveRole(db, sessionId);
    if (!role) throw new ApiError(401, "UNAUTHORIZED", "Session is closed");
    if (role !== "admin") throw new ApiError(403, "FORBIDDEN", "Admin role required");
    next();
  };
}

/** Гостя пропускает без userId: для адресов, где ученик видит больше гостя. */
export function optionalUser(access: AccessTokens): RequestHandler {
  return async (req, res, next) => {
    res.locals.userId = (await readToken(access, req))?.userId;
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
