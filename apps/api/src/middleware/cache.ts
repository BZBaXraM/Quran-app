import type { Response } from "express";

/**
 * Для данных, одинаковых у всех. Вызывать после получения данных, чтобы ошибки не кешировались.
 * ETag и ответ 304 добавляет сам Express.
 */
export function setPublicCache(res: Response): Response {
  return res.set("Cache-Control", "public, max-age=3600");
}
