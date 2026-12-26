import { runMigrations } from "../src/db/migrate";
import { run } from "./run";

await run("db:migrate", runMigrations);
