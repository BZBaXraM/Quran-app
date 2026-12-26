import { z } from "zod";
import { arabicViewSchema } from "./course";
import { ayahPlaceSchema } from "./personal";

export const cardIdSchema = z.uuid();

export const dueResponseSchema = z.object({
  cards: z.array(z.object({ id: z.string(), isNew: z.boolean(), front: arabicViewSchema })),
});
export type DueResponse = z.infer<typeof dueResponseSchema>;
export type DueCard = DueResponse["cards"][number];

/** id создаёт клиент: повторная отправка не засчитает оценку дважды. */
export const reviewSchema = z.object({
  id: z.uuid().optional(),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});
export type Review = z.infer<typeof reviewSchema>;

export const reviewResponseSchema = z.object({ dueAt: z.string(), isDueToday: z.boolean() });
export type ReviewResponse = z.infer<typeof reviewResponseSchema>;

export const translitOfferSchema = z.enum(["tap", "hidden"]);
export type TranslitOffer = z.infer<typeof translitOfferSchema>;
export const declineOfferSchema = z.object({ offer: translitOfferSchema });

export const dashboardResponseSchema = z.object({
  /** null, если пройдены все уроки. */
  nextLesson: z
    .object({ slug: z.string(), titleAz: z.string(), moduleTitleAz: z.string() })
    .nullable(),
  dueCount: z.number(),
  streak: z.object({ days: z.number(), isTodayDone: z.boolean() }),
  position: ayahPlaceSchema.nullable(),
  /** Предложение реже показывать транскрипцию (после модулей 4 и 8). */
  translitOffer: translitOfferSchema.nullable(),
});
export type DashboardResponse = z.infer<typeof dashboardResponseSchema>;
