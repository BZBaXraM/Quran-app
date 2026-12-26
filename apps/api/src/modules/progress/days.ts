/** Дата по календарю ученика, "2026-12-27". */
export function localDay(now: Date, timezone: string): string {
  const instant = Temporal.Instant.fromEpochMilliseconds(now.getTime());
  return instant.toZonedDateTimeISO(timezone).toPlainDate().toString();
}

/** Начало и конец сегодняшнего дня ученика. При переводе часов в сутках бывает 23 или 25 часов. */
export function dayBounds(now: Date, timezone: string): { start: Date; end: Date } {
  const instant = Temporal.Instant.fromEpochMilliseconds(now.getTime());
  const start = instant.toZonedDateTimeISO(timezone).startOfDay();
  const end = start.add({ days: 1 }).startOfDay();
  return { start: new Date(start.epochMilliseconds), end: new Date(end.epochMilliseconds) };
}

/**
 * Сколько дней подряд ученик занимался. Пока сегодняшний день не закончился, серия не прервана:
 * без занятия сегодня она считается по вчерашний день.
 */
export function streakOf(days: string[], today: string) {
  const active = new Set(days);
  const isTodayDone = active.has(today);
  let day = Temporal.PlainDate.from(today);
  if (!isTodayDone) day = day.subtract({ days: 1 });
  let count = 0;
  while (active.has(day.toString())) {
    count++;
    day = day.subtract({ days: 1 });
  }
  return { days: count, isTodayDone };
}
