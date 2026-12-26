import type { Db } from "../../db/client";

export async function pingDb(db: Db): Promise<void> {
  await db`select 1`;
}
