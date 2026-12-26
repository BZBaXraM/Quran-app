import { seedLetters } from "../src/modules/letters/service";
import { run } from "./run";

await run("seed-letters", seedLetters);
