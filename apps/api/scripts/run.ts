import { createDb, type Db } from "../src/db/client";
import { parseEnv } from "../src/env";

/** Общая обвязка скриптов: база, вывод результата, код выхода 1 при ошибке. */
export async function run(name: string, task: (db: Db) => Promise<unknown>) {
  const startedAt = performance.now();
  try {
    const db = createDb(parseEnv(process.env).DATABASE_URL);
    try {
      const result = await task(db);
      const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);
      console.log(`${name}: готово за ${seconds} с`, result ?? "");
    } finally {
      await db.$client.end({ timeout: 5 });
    }
  } catch (err) {
    console.error(`${name}: ${err instanceof Error ? err.message : err}`);
    process.exitCode = 1;
  }
}
