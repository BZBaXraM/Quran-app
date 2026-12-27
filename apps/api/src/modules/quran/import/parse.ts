import { Database } from "bun:sqlite";
import { SURAH_COUNT, type WordTiming } from "@oxu/shared";

export const AYAH_COUNT = 6236;

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function attributes(tag: string): Record<string, string> {
  return Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
}

export type SourceAyah = { surah: number; number: number; text: string; bismillah: string | null };

export function parseTanzil(xml: string): SourceAyah[] {
  const body = xml.slice(xml.indexOf("<quran>"));
  assert(!body.includes("&"), "Tanzil: в тексте есть XML-сущности, разбор их не поддерживает");
  const ayahs: SourceAyah[] = [];
  let surah = 0;
  for (const [tag, name] of body.matchAll(/<(sura|aya) [^>]*>/g)) {
    const attrs = attributes(tag);
    if (name === "sura") {
      surah = Number(attrs.index);
    } else {
      const { index, text, bismillah = null } = attrs;
      assert(text, `Tanzil: пустой аят ${surah}:${index}`);
      ayahs.push({ surah, number: Number(index), text, bismillah });
    }
  }
  assert(surah === SURAH_COUNT, `Tanzil: ожидалось ${SURAH_COUNT} сур, получено ${surah}`);
  assert(
    ayahs.length === AYAH_COUNT,
    `Tanzil: ожидалось ${AYAH_COUNT} аятов, а их ${ayahs.length}`,
  );
  return ayahs;
}

type Place = { index: number; surah: number; ayah: number };

export function parseMetadata(xml: string) {
  const tags = (name: string) =>
    [...xml.matchAll(new RegExp(`<${name} [^>]*>`, "g"))].map((m) => attributes(m[0]));
  const places = (name: string): Place[] =>
    tags(name).map((a) => ({
      index: Number(a.index),
      surah: Number(a.sura),
      ayah: Number(a.aya),
    }));
  const surahs = tags("sura").map((a) => {
    assert(a.type === "Meccan" || a.type === "Medinan", `Метаданные: тип суры ${a.index}`);
    assert(a.name, `Метаданные: нет названия суры ${a.index}`);
    const revelation = a.type === "Meccan" ? ("meccan" as const) : ("medinan" as const);
    return { id: Number(a.index), nameAr: a.name, ayahCount: Number(a.ayas), revelation };
  });
  const juzs = places("juz");
  const pages = places("page");
  assert(surahs.length === SURAH_COUNT, "Метаданные: неверное число сур");
  assert(
    juzs.length === 30 && pages.length === 604,
    "Метаданные: неверное число джузов или страниц",
  );
  return { surahs, juzs, pages };
}

/** Номер последнего джуза или страницы, начавшихся не позже этого аята. */
export function placeOf(places: Place[], surah: number, ayah: number): number {
  const place = places.findLast((p) => p.surah < surah || (p.surah === surah && p.ayah <= ayah));
  assert(place, `Нет джуза или страницы для ${surah}:${ayah}`);
  return place.index;
}

/** Копия для поиска: без огласовок и знаков, формы алифа, хамзы и йа сведены к одной. */
export function toSearchText(text: string): string {
  return text
    .replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[أإٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/[ئى]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ +/g, " ")
    .trim();
}

export type SourceTranslation = {
  version: string;
  sourceUrl: string;
  ayahs: { surah: number; number: number; text: string; footnotes: string | null }[];
};

export function parseQuranEnc(xml: string): SourceTranslation {
  const version = xml.match(/<updated_at>[^<]*\((v[\d.]+)/)?.[1];
  const sourceUrl = xml.match(/<url>([^<]+)<\/url>/)?.[1];
  assert(version && sourceUrl, "QuranEnc: нет версии или адреса источника");
  const content = (block: string, tag: string) =>
    block.match(new RegExp(`<${tag}><!\\[CDATA\\[([\\s\\S]*)\\]\\]></${tag}>`))?.[1] ?? null;
  const ayahs = [...xml.matchAll(/<sura number="(\d+)">([\s\S]*?)<\/sura>/g)].flatMap((sura) =>
    [...(sura[2] ?? "").matchAll(/<aya number="(\d+)">([\s\S]*?)<\/aya>/g)].map((aya) => {
      const text = content(aya[2] ?? "", "translation");
      assert(text !== null && text.trim() !== "", `QuranEnc: нет перевода ${sura[1]}:${aya[1]}`);
      const footnotes = content(aya[2] ?? "", "footnotes");
      return { surah: Number(sura[1]), number: Number(aya[1]), text, footnotes };
    }),
  );
  assert(
    ayahs.length === AYAH_COUNT,
    `QuranEnc: переведено ${ayahs.length} аятов из ${AYAH_COUNT}`,
  );
  return { version, sourceUrl, ayahs };
}

/** XML для тафсира QuranEnc не выпускает, только SQLite. */
export function parseTafsir(file: Buffer): { surah: number; number: number; text: string }[] {
  const db = Database.deserialize(file, true);
  try {
    const rows = db
      .query<{ sura: number; aya: number; translation: string | null; footnotes: string }, []>(
        "select sura, aya, translation, footnotes from translations order by id",
      )
      .all();
    assert(rows.length === AYAH_COUNT, `Тафсир: ${rows.length} аятов из ${AYAH_COUNT}`);
    return rows.map(({ sura, aya, translation, footnotes }) => {
      assert(
        translation !== null && translation.trim() !== "",
        `Тафсир: нет текста ${sura}:${aya}`,
      );
      // В версии 1.0.0 сносок нет, и экран их не показывает. Молча терять их нельзя.
      assert(!footnotes, `Тафсир: появились сноски ${sura}:${aya}`);
      return { surah: sura, number: aya, text: translation };
    });
  } finally {
    db.close();
  }
}

type Segment = [firstWord: number, afterLastWord: number, startMs: number, endMs: number];
export type SourceTiming = { surah: number; ayah: number; segments: Segment[] };

/** Тайминги годятся, только если каждое слово аята имеет ровно один отрезок, и они идут по порядку. */
export function checkTiming(
  segments: Segment[],
  wordCount: number,
): { timing: WordTiming[]; problem: null } | { timing: null; problem: string } {
  const reject = (problem: string) => ({ timing: null, problem });
  const covered = Math.max(0, ...segments.map((s) => s[1]));
  if (covered !== wordCount) return reject(`слов в таймингах ${covered}, в тексте ${wordCount}`);
  if (segments.some((s) => s[1] - s[0] !== 1)) return reject("несколько слов в одном отрезке");
  if (segments.length !== wordCount || segments.some((s, i) => s[0] !== i)) {
    return reject("есть слова без отрезка");
  }
  const isOrdered = segments.every((s, i) => s[2] < s[3] && s[2] >= (segments[i - 1]?.[3] ?? 0));
  if (!isOrdered) return reject("неверный порядок времени");
  return { timing: segments.map((s) => [s[0] + 1, s[2], s[3]]), problem: null };
}
