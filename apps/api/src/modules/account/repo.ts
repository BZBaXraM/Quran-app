import { eq } from "drizzle-orm";
import type { Db } from "../../db/client";
import { user, verification } from "../../db/schema";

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
