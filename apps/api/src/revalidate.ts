import { logger } from "./logger";

/** Сбрасывает кеш страницы суры в Next.js. false, если не получилось. */
export type Revalidate = (surahId: number) => Promise<boolean>;

export function createRevalidate(webUrl: string, secret: string): Revalidate {
  return async (surahId) => {
    try {
      const res = await fetch(new URL("/internal/revalidate", webUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
        body: JSON.stringify({ tag: `surah-${surahId}` }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) logger.error({ status: res.status, surahId }, "revalidation failed");
      return res.ok;
    } catch (err) {
      logger.error({ err, surahId }, "revalidation failed");
      return false;
    }
  };
}
