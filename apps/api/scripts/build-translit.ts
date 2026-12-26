import { buildTranslit } from "../src/modules/quran/import/service";
import { run } from "./run";

await run("build-translit", buildTranslit);
