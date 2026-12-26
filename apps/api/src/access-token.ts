import { createHmac } from "node:crypto";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@oxu/shared";
import { jwtVerify, SignJWT } from "jose";

/** Сколько действует access-токен. Отозвать его раньше нельзя, поэтому срок короткий. */
export const ACCESS_SECONDS = 15 * 60;

export type AccessClaims = { userId: string; sessionId: string };

/** JWT, который проверяется без базы. Личных данных внутри нет: только id ученика и сессии. */
export function createAccessTokens(secret: string, baseUrl: string) {
  // Свой ключ: другие JWT, подписанные тем же секретом, за access-токен не сойдут.
  const key = createHmac("sha256", secret).update("oxu access token").digest();
  const prefix = baseUrl.startsWith("https://") ? "__Secure-" : "";
  return {
    accessCookie: prefix + ACCESS_COOKIE,
    refreshCookie: prefix + REFRESH_COOKIE,
    sign: ({ userId, sessionId }: AccessClaims, seconds = ACCESS_SECONDS) =>
      new SignJWT({ sid: sessionId })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(userId)
        .setIssuedAt()
        .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
        .sign(key),
    async verify(token: string): Promise<AccessClaims | null> {
      const result = await jwtVerify(token, key, { algorithms: ["HS256"] }).catch(() => null);
      const { sub, sid } = result?.payload ?? {};
      return sub && typeof sid === "string" ? { userId: sub, sessionId: sid } : null;
    },
  };
}

export type AccessTokens = ReturnType<typeof createAccessTokens>;
