import { grantAdmin } from "../src/modules/account/repo";
import { run } from "./run";

await run("admin:grant", async (db) => {
  const email = process.argv[2];
  if (!email) throw new Error("укажите email: bun run admin:grant <email>");
  if (!(await grantAdmin(db, email))) throw new Error("пользователь не найден");
});
