/** Куда вернуть после входа. Только адрес этого сайта: иначе ссылка на вход уводила бы на чужой. */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/panel";
  try {
    const base = "http://oxu.invalid";
    const url = new URL(next, base);
    // Браузер понимает "/\evil.example" и "//evil.example" как другой сайт.
    return url.origin === base ? url.pathname + url.search + url.hash : "/panel";
  } catch {
    return "/panel";
  }
}
