import type { importTimings } from "./service";

/** Отчёт не содержит даты: повторный импорт тех же данных не меняет файл. */
export function timingReport({ ayahs, problems }: Awaited<ReturnType<typeof importTimings>>) {
  const byProblem = Map.groupBy(problems, (p) =>
    p.problem.startsWith("слов в таймингах") ? "число слов не сходится" : p.problem,
  );
  const share = ((100 * (ayahs - problems.length)) / ayahs).toFixed(1).replace(".", ",");
  return `# Отчёт об импорте таймингов

Создаётся командой \`bun run data:import\`, руками не править.

- Чтец: Хусари, учебная запись (\`Husary_Muallim_128kbps\`)
- Источник: [cpfair/quran-align](https://github.com/cpfair/quran-align), выпуск 2016-11-24, CC BY 4.0
- Аятов с подсветкой слов: ${ayahs - problems.length} из ${ayahs} (${share}%)
- Аятов без подсветки (\`timing = null\`): ${problems.length}

| Причина | Аятов |
|---|---|
${[...byProblem].map(([problem, list]) => `| ${problem} | ${list.length} |`).join("\n")}

## Аяты без подсветки

| Аят | Причина |
|---|---|
${problems.map(({ ref, problem }) => `| ${ref} | ${problem} |`).join("\n")}
`;
}
