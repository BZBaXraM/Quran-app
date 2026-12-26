import { z } from "zod";

export const letterSchema = z.object({
  id: z.number(),
  char: z.string(),
  nameAz: z.string(),
  translitFull: z.string(),
  translitSimple: z.string(),
  isSun: z.boolean(),
  isHeavy: z.boolean(),
  /** Соединяется ли буква со следующей. */
  joinsLeft: z.boolean(),
  hintAz: z.string(),
});
export type Letter = z.infer<typeof letterSchema>;

export const letterListResponseSchema = z.object({ letters: z.array(letterSchema) });
export type LetterListResponse = z.infer<typeof letterListResponseSchema>;
