import { timingReport } from "../src/modules/quran/import/report";
import { importTimings } from "../src/modules/quran/import/service";
import { run } from "./run";

await run("import-timings", async (db) => {
  const result = await importTimings(db);
  await Bun.write(new URL("../../../docs/import-report.md", import.meta.url), timingReport(result));
  return { ayahs: result.ayahs, withoutTiming: result.problems.length };
});
