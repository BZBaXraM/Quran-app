import { and, asc, eq, gt, lt, notExists, sql } from "drizzle-orm";
import type { Db } from "../../db/client";
import { cards, reviewLogs } from "../../db/schema";
import type { StoredCard } from "./schedule";

const reps = sql<number>`(${cards.fsrs}->>'reps')::int`;

export async function createCards(db: Db, rows: (typeof cards.$inferInsert)[]) {
  if (rows.length > 0) await db.insert(cards).values(rows).onConflictDoNothing();
}

/** Уже начатые карточки, срок которых наступает до указанного времени. */
export function listStarted(db: Db, userId: string, before: Date) {
  return db
    .select({ id: cards.id, itemKey: cards.itemKey })
    .from(cards)
    .where(and(eq(cards.userId, userId), lt(cards.dueAt, before), gt(reps, 0)))
    .orderBy(asc(cards.dueAt), asc(cards.id));
}

/** Ещё не показанные карточки в порядке уроков. */
export function listNew(db: Db, userId: string, limit: number) {
  return db
    .select({ id: cards.id, itemKey: cards.itemKey })
    .from(cards)
    .where(and(eq(cards.userId, userId), eq(reps, 0)))
    .orderBy(asc(cards.dueAt), asc(cards.id))
    .limit(limit);
}

/** Сколько карточек впервые показано начиная с этого времени. */
export async function countIntroduced(db: Db, userId: string, since: Date): Promise<number> {
  const earlier = db
    .select({ cardId: reviewLogs.cardId })
    .from(reviewLogs)
    .where(and(eq(reviewLogs.cardId, cards.id), lt(reviewLogs.reviewedAt, since)));
  return db.$count(cards, and(eq(cards.userId, userId), gt(reps, 0), notExists(earlier)));
}

type Rate = (card: StoredCard) => { fsrs: StoredCard; dueAt: Date };
type Log = { id: string; rating: number; reviewedAt: Date };

/**
 * Записывает оценку и новый срок. undefined, если у ученика нет такой карточки. Повтор с тем же
 * id оценку не меняет. Блокировка строки не даёт двум запросам посчитать срок от одного состояния.
 */
export function saveReview(db: Db, userId: string, cardId: string, log: Log, rate: Rate) {
  return db.transaction(async (tx) => {
    const [card] = await tx
      .select({ fsrs: cards.fsrs, dueAt: cards.dueAt })
      .from(cards)
      .where(and(eq(cards.id, cardId), eq(cards.userId, userId)))
      .for("update");
    if (!card) return undefined;
    const logged = await tx
      .insert(reviewLogs)
      .values({ ...log, cardId })
      .onConflictDoNothing()
      .returning({ id: reviewLogs.id });
    if (logged.length === 0) return card.dueAt;
    const next = rate(card.fsrs);
    await tx.update(cards).set(next).where(eq(cards.id, cardId));
    return next.dueAt;
  });
}
