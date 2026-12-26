import type { WordTiming } from "@oxu/shared";

// Между соседними словами в таймингах 10 мс и больше: короткий разрыв не должен мигать.
const GAP_MS = 300;

/**
 * Слово, звучащее в этот момент, или null, если чтец молчит.
 * В учебной записи после фразы идёт пауза в несколько секунд: в ней повторяет ученик.
 */
export function wordAt(timing: WordTiming[], ms: number): number | null {
  let low = 0;
  let high = timing.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((timing[middle]?.[1] ?? 0) <= ms) low = middle + 1;
    else high = middle;
  }
  const word = timing[low - 1];
  return word && ms <= word[2] + GAP_MS ? word[0] : null;
}
