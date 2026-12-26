import type { ArabicRef, DueResponse, Letter, Review, ReviewResponse } from "@oxu/shared";
import { HARAKAT, LETTER_SLUGS } from "@oxu/shared";
import type { Db } from "../../db/client";
import { ApiError } from "../../middleware/error";
import { createResolver } from "../lessons/resolve";
import { listLetters } from "../letters/repo";
import { dayBounds } from "../progress/days";
import { recordActivity } from "../progress/service";
import { getSettings } from "../settings/service";
import * as repo from "./repo";
import { newCard, rateCard } from "./schedule";

/** "letter:ba", "syllable:ba:fatha" или "word:1:2:1" в букву, слог или ссылку на слово. */
export function itemRef(itemKey: string, letters: Letter[]): ArabicRef {
  const [kind, slug, mark] = itemKey.split(":");
  if (kind === "word") return { word: itemKey.slice("word:".length) };
  const char = letters.find(({ id }) => LETTER_SLUGS[id - 1] === slug)?.char;
  const sign = kind === "syllable" ? HARAKAT[mark as keyof typeof HARAKAT] : "";
  if (!char || sign === undefined) throw new Error(`Неизвестная карточка ${itemKey}`);
  return { text: char + sign };
}

/** Карточки урока. Уже существующие не меняются. */
export async function addCards(db: Db, userId: string, items: string[], now: Date) {
  const rows = items.map((itemKey, i) => {
    const dueAt = new Date(now.getTime() + i); // порядок показа новых: как в уроке
    return { id: crypto.randomUUID(), userId, itemKey, fsrs: newCard(dueAt), dueAt };
  });
  await repo.createCards(db, rows);
}

/** Сначала повторения, срок которых наступит сегодня, затем новые в пределах дневной нормы. */
async function listDue(db: Db, userId: string, now: Date) {
  const { timezone, newCardsPerDay } = await getSettings(db, userId);
  const { start, end } = dayBounds(now, timezone);
  const [started, introduced] = await Promise.all([
    repo.listStarted(db, userId, end),
    repo.countIntroduced(db, userId, start),
  ]);
  const fresh = await repo.listNew(db, userId, Math.max(0, newCardsPerDay - introduced));
  return [
    ...started.map((card) => ({ ...card, isNew: false })),
    ...fresh.map((card) => ({ ...card, isNew: true })),
  ];
}

export async function countDue(db: Db, userId: string, now: Date): Promise<number> {
  return (await listDue(db, userId, now)).length;
}

export async function getDue(
  db: Db,
  userId: string,
  now: Date,
  audioBaseUrl: string | undefined,
): Promise<DueResponse> {
  const [due, letters] = await Promise.all([listDue(db, userId, now), listLetters(db)]);
  const cards = due.map((card) => ({ ...card, ref: itemRef(card.itemKey, letters) }));
  const extra = cards.map((card) => card.ref);
  const { arabic } = await createResolver(db, { exercises: [], extra }, audioBaseUrl);
  return { cards: cards.map(({ id, isNew, ref }) => ({ id, isNew, front: arabic(ref) })) };
}

export async function reviewCard(
  db: Db,
  userId: string,
  cardId: string,
  { id = crypto.randomUUID(), rating }: Review,
  now: Date,
): Promise<ReviewResponse> {
  const log = { id, rating, reviewedAt: now };
  const dueAt = await repo.saveReview(db, userId, cardId, log, (card) =>
    rateCard(card, rating, now),
  );
  if (!dueAt) throw new ApiError(404, "NOT_FOUND", "Card not found");
  await recordActivity(db, userId, now);
  const { timezone } = await getSettings(db, userId);
  return { dueAt: dueAt.toISOString(), isDueToday: dueAt < dayBounds(now, timezone).end };
}
