import { seedLessons } from "../src/modules/lessons/seed";
import { run } from "./run";

await run("seed-lessons", seedLessons);
