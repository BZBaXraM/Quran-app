import type { Review } from "@oxu/shared";
import { type Card, createEmptyCard, fsrs, type Grade } from "ts-fsrs";

/** Карточка FSRS в JSON: даты строками. */
export type StoredCard = Omit<Card, "due" | "last_review"> & { due: string; last_review?: string };

const scheduler = fsrs();
const toStored = (card: Card): StoredCard => JSON.parse(JSON.stringify(card));

export const newCard = (now: Date): StoredCard => toStored(createEmptyCard(now));

export function rateCard(card: StoredCard, rating: Review["rating"], now: Date) {
  const next = scheduler.next(card, now, rating as Grade).card;
  return { fsrs: toStored(next), dueAt: next.due };
}
