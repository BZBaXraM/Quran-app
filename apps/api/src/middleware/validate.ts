import { z } from "zod";
import { ApiError } from "./error";

/** Проверяет вход по схеме из packages/shared; при ошибке отвечает 400 VALIDATION. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new ApiError(400, "VALIDATION", "Invalid input", z.flattenError(result.error));
}
