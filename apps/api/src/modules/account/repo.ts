import { and, eq, gt, lte, sql } from "drizzle-orm";
import type { Db } from "../../db/client";
import { session, user, verification } from "../../db/schema";

/** Better Auth хранит id пользователя в value записи о сбросе пароля. */
export async function deleteVerifications(db: Db, userId: string) {
  await db.delete(verification).where(eq(verification.value, userId));
}

export async function grantAdmin(db: Db, email: string): Promise<boolean> {
  const rows = await db
    .update(user)
    .set({ role: "admin" })
    .where(eq(user.email, email.toLowerCase()))
    .returning({ id: user.id });
  return rows.length === 1;
}

export async function findUser(db: Db, id: string) {
  const columns = { name: user.name, email: user.email, role: user.role };
  const [row] = await db.select(columns).from(user).where(eq(user.id, id));
  return row ?? null;
}

/** Роль по живой сессии: после выхода или сброса пароля access-токен ещё цел, а сессии уже нет. */
export async function findLiveRole(db: Db, sessionId: string) {
  const [row] = await db
    .select({ role: user.role })
    .from(session)
    .innerJoin(user, eq(user.id, session.userId))
    .where(and(eq(session.id, sessionId), gt(session.expiresAt, sql`now()`)));
  return row?.role ?? null;
}

type Rotation = { token: string; next: string; now: Date; expiresAt: Date };

/** Меняет токен одним запросом: из двух одновременных обновлений пройдёт только одно. */
export async function rotateSession(db: Db, { token, next, now, expiresAt }: Rotation) {
  const [updated] = await db
    .update(session)
    .set({ token: next, previousToken: token, rotatedAt: now, expiresAt })
    .where(and(eq(session.token, token), gt(session.expiresAt, now)))
    .returning();
  if (!updated) return null;
  const [owner] = await db.select().from(user).where(eq(user.id, updated.userId));
  return owner ? { session: updated, user: owner } : null;
}

export async function findSessionOfToken(db: Db, family: string, now: Date) {
  const isSameFamily = sql`split_part(${session.token}, '.', 1) = ${family}`;
  const [row] = await db
    .select()
    .from(session)
    .where(and(isSameFamily, gt(session.expiresAt, now)));
  return row ?? null;
}

export async function closeSession(db: Db, id: string) {
  await db.delete(session).where(eq(session.id, id));
}

export async function deleteExpiredSessions(db: Db, userId: string) {
  await db
    .delete(session)
    .where(and(eq(session.userId, userId), lte(session.expiresAt, sql`now()`)));
}
