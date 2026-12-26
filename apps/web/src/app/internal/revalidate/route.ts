import { createHash, timingSafeEqual } from "node:crypto";
import { DEV_REVALIDATE_SECRET, revalidateSchema } from "@oxu/shared";
import { revalidateTag } from "next/cache";

const isProduction = process.env.NODE_ENV === "production";
const SECRET = process.env.REVALIDATE_SECRET || (isProduction ? undefined : DEV_REVALIDATE_SECRET);

const hash = (value: string) => createHash("sha256").update(value).digest();

/** Вызывает API после правки в админке. Без секрета в продакшене обработчик закрыт. */
export async function POST(req: Request) {
  const given = req.headers.get("authorization") ?? "";
  if (!SECRET || !timingSafeEqual(hash(given), hash(`Bearer ${SECRET}`))) {
    return new Response(null, { status: 401 });
  }
  const body = revalidateSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 400 });
  // expire 0: первый же посетитель видит правку, а не прежнюю страницу.
  revalidateTag(body.data.tag, { expire: 0 });
  return new Response(null, { status: 204 });
}
