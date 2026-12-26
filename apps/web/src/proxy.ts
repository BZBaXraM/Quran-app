import { ACCESS_COOKIE, REFRESH_COOKIE } from "@oxu/shared";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_INTERNAL_URL || "http://localhost:4000";
const SITE_URL = process.env.BETTER_AUTH_URL || "http://localhost:3000";

/**
 * Серверные компоненты не могут записать cookie. Поэтому, если access-токен истёк, обновляем
 * токены здесь: новые получают и страница, и браузер.
 */
export async function proxy(request: NextRequest) {
  const names = request.cookies.getAll().map(({ name }) => name);
  const has = (cookie: string) => names.some((name) => name.endsWith(cookie));
  if (has(ACCESS_COOKIE) || !has(REFRESH_COOKIE)) return NextResponse.next();

  const res = await fetch(`${API_URL}/api/auth/refresh`, {
    method: "POST",
    headers: { cookie: request.headers.get("cookie") ?? "", origin: SITE_URL },
    cache: "no-store",
  }).catch(() => null);
  const setCookies = res?.headers.getSetCookie() ?? [];
  for (const line of setCookies) {
    const [, name = "", value = ""] = line.match(/^([^=]+)=([^;]*)/) ?? [];
    if (value) request.cookies.set(name, decodeURIComponent(value));
    else request.cookies.delete(name);
  }
  const response = NextResponse.next({ request: { headers: request.headers } });
  for (const line of setCookies) response.headers.append("set-cookie", line);
  return response;
}

// Только страницы с личными данными: остальные статические, cookie им не нужны.
export const config = {
  matcher: ["/", "/panel/:path*", "/kurs/:path*", "/tekrar/:path*", "/admin/:path*"],
};
