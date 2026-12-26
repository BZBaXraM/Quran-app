import { randomBytes, randomUUID } from "node:crypto";
import type { BetterAuthPlugin, GenericEndpointContext } from "better-auth";
import { createAuthEndpoint, createAuthMiddleware } from "better-auth/api";
import { deleteSessionCookie, expireCookie, setSessionCookie } from "better-auth/cookies";
import { ACCESS_SECONDS, type AccessClaims, type AccessTokens } from "./access-token";
import type { Db } from "./db/client";
import { closeSession, findSessionOfToken, rotateSession } from "./modules/account/repo";

/**
 * Две вкладки могут обновиться одновременно, и вторая пришлёт уже заменённый токен. В течение
 * этого срока она получит новый access-токен, позже такой токен считается украденным.
 */
const REUSE_GRACE_MS = 60_000;

/** Все токены одной сессии начинаются одинаково: так узнаём и давно заменённый. */
const nextToken = (family: string) => `${family}.${randomBytes(32).toString("base64url")}`;
export const firstToken = () => nextToken(randomUUID());

/** Refresh-токен это токен сессии Better Auth: он лежит в базе и меняется при каждом обновлении. */
export function refreshTokens(db: Db, access: AccessTokens) {
  const accessCookie = (ctx: GenericEndpointContext) =>
    // Cookie исчезает чуть раньше самого токена: просроченный браузер не пришлёт.
    ctx.context.createAuthCookie("access_token", { maxAge: ACCESS_SECONDS - 60 });
  const setAccess = async (ctx: GenericEndpointContext, claims: AccessClaims) => {
    const { name, attributes } = accessCookie(ctx);
    ctx.setCookie(name, await access.sign(claims), attributes);
  };

  return {
    id: "oxu-refresh-tokens",
    hooks: {
      after: [
        {
          matcher: () => true,
          handler: createAuthMiddleware(async (ctx) => {
            const created = ctx.context.newSession?.session;
            if (created) await setAccess(ctx, { userId: created.userId, sessionId: created.id });
            else if (ctx.path === "/sign-out" || ctx.path === "/delete-user") {
              expireCookie(ctx, accessCookie(ctx));
            }
          }),
        },
      ],
    },
    endpoints: {
      refresh: createAuthEndpoint(
        "/refresh",
        { method: "POST", requireHeaders: true },
        async (ctx) => {
          const { authCookies, secret, sessionConfig } = ctx.context;
          const token = await ctx.getSignedCookie(authCookies.sessionToken.name, secret);
          const now = new Date();
          if (token) {
            const [family = ""] = token.split(".");
            const expiresAt = new Date(now.getTime() + sessionConfig.expiresIn * 1000);
            const next = nextToken(family);
            const rotated = await rotateSession(db, { token, next, now, expiresAt });
            if (rotated) {
              await setSessionCookie(ctx, rotated, false);
              return ctx.json({ ok: true });
            }
            const known = await findSessionOfToken(db, family, now);
            const isRace =
              known?.previousToken === token &&
              known.rotatedAt !== null &&
              now.getTime() - known.rotatedAt.getTime() < REUSE_GRACE_MS;
            if (known && isRace) {
              await setAccess(ctx, { userId: known.userId, sessionId: known.id });
              return ctx.json({ ok: true });
            }
            if (known) {
              ctx.context.logger.warn("refresh token reuse, session is closed");
              await closeSession(db, known.id);
            }
          }
          deleteSessionCookie(ctx);
          expireCookie(ctx, accessCookie(ctx));
          ctx.setStatus(401);
          return ctx.json({ code: "UNAUTHORIZED" });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
