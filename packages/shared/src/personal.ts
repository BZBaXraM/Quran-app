import { z } from "zod";

export const ayahIdSchema = z.coerce.number().int().positive();

export const ayahPlaceSchema = z.object({
  ayahId: z.number(),
  surahId: z.number(),
  surahNameAz: z.string(),
  number: z.number(),
});
export type AyahPlace = z.infer<typeof ayahPlaceSchema>;

export const bookmarksResponseSchema = z.object({ bookmarks: z.array(ayahPlaceSchema) });
export type BookmarksResponse = z.infer<typeof bookmarksResponseSchema>;

export const readingPositionSchema = z.object({ ayahId: z.number().int().positive() }).strict();
export const readingPositionResponseSchema = z.object({ position: ayahPlaceSchema.nullable() });
export type ReadingPositionResponse = z.infer<typeof readingPositionResponseSchema>;

export const deleteAccountSchema = z.object({ password: z.string().min(1).max(128) }).strict();
