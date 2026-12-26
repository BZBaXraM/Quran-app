import type { Letter } from "@oxu/shared";
import { asc } from "drizzle-orm";
import type { Db } from "../../db/client";
import { letters } from "../../db/schema";

export function listLetters(db: Db): Promise<Letter[]> {
  return db.select().from(letters).orderBy(asc(letters.id));
}

export async function saveLetters(db: Db, rows: Letter[]) {
  await db.transaction(async (tx) => {
    for (const { id, ...values } of rows) {
      await tx
        .insert(letters)
        .values({ id, ...values })
        .onConflictDoUpdate({ target: letters.id, set: values });
    }
  });
}
