import {
  ALIF,
  ALIF_MAKSURA,
  ALIF_WASLA,
  CONSONANTS,
  HA,
  HAMZA_SOUND,
  HEAVY,
  LAM,
  lookupMuqattaat,
  MARK,
  SUN,
  TA_MARBUTA,
  TATWEEL,
  WAW,
  YA,
} from "./letters";
import { toSimple } from "./simple";

export type Mode = "full" | "simple";

type Vowel = "a" | "i" | "u";

/** Буква вместе со всеми знаками над и под ней. */
type Cluster = { base: string; marks: string };

/** Кусок вывода: согласная (или готовая строка) и гласная после неё. */
type Segment = {
  lead: string;
  heavy: boolean;
  vowel: Vowel | null;
  long: boolean;
  tanwin: boolean;
  /** Долгота обозначена малым вав или йа после ه: при остановке не читается. */
  smallAfterHa: boolean;
};

const SHORT_VOWELS: [string, Vowel][] = [
  [MARK.fatha, "a"],
  [MARK.kasra, "i"],
  [MARK.damma, "u"],
];
const TANWINS: [string, Vowel][] = [
  [MARK.fathatan, "a"],
  [MARK.kasratan, "i"],
  [MARK.dammatan, "u"],
];

const segment = (lead: string, extra: Partial<Segment> = {}): Segment => ({
  lead,
  heavy: false,
  vowel: null,
  long: false,
  tanwin: false,
  smallAfterHa: false,
  ...extra,
});

const has = (cluster: Cluster | undefined, mark: string) => cluster?.marks.includes(mark) ?? false;

const vowelOf = (cluster: Cluster, table: [string, Vowel][]) =>
  table.find(([mark]) => has(cluster, mark))?.[1] ?? null;

/** Нет ни гласной, ни сукуна, ни ташдида. Знаки остановки, мадда и малый мим не считаются. */
const isBare = (cluster: Cluster) =>
  !/[\u064B-\u0652\u0654\u0670\u06E5-\u06E8]/.test(cluster.marks);

const isSilent = (cluster: Cluster) =>
  has(cluster, MARK.silent) || has(cluster, MARK.silentUnlessPause);

function parseClusters(word: string): Cluster[] {
  const clusters: Cluster[] = [];
  for (const char of word) {
    const last = clusters.at(-1);
    if (/[\u0621-\u064A\u0671]/.test(char)) clusters.push({ base: char, marks: "" });
    else if (last && /[\u064B-\u0654\u0670\u06D6-\u06ED]/.test(char)) last.marks += char;
    else throw new Error(`Неожиданный символ U+${char.codePointAt(0)?.toString(16)} в «${word}»`);
  }
  return clusters;
}

/** Правило 8: два лам, второй с ташдидом и фатхой, затем ه в конце слова или «Аллахумма». */
function isAllahLam(clusters: Cluster[], index: number): boolean {
  const lam = clusters[index];
  const ha = clusters[index + 1];
  if (lam?.base !== LAM || !has(lam, MARK.shadda) || !has(lam, MARK.fatha)) return false;
  if (clusters[index - 1]?.base !== LAM || ha?.base !== HA || vowelOf(ha, SHORT_VOWELS) === null) {
    return false;
  }
  const rest = clusters.slice(index + 2);
  return (
    rest.length === 0 || (rest.length === 1 && rest[0]?.base === "م" && has(rest[0], MARK.shadda))
  );
}

/** Что начинает соединительная хамза, стоящая на месте index. */
function waslaKind(clusters: Cluster[], index: number): "allah" | "relative" | "article" | "verb" {
  const lam = clusters[index + 1];
  const next = clusters[index + 2];
  if (lam?.base !== LAM) return "verb";
  if (isAllahLam(clusters, index + 2)) return "allah";
  if (has(lam, MARK.shadda)) {
    // ٱلَّذِي и родственные ему слова против ٱلَّيْل, где артикль и корень пишутся одной лам.
    return next?.base === YA && has(next, MARK.sukun) ? "article" : "relative";
  }
  // Артикль перед солнечной буквой уподобился бы ей, значит лам с сукуном здесь часть корня.
  if (has(lam, MARK.sukun) && next && SUN.has(next.base)) return "verb";
  return "article";
}

/** Правило 7: гласная соединительной хамзы в начале аята. */
function initialWaslaVowel(clusters: Cluster[]): string {
  const kind = waslaKind(clusters, 0);
  if (kind === "allah") return "a";
  if (kind !== "verb") return "ə";
  const letters = clusters.flatMap((c) =>
    has(c, MARK.shadda) ? [{ ...c, marks: MARK.sukun }, c] : [c],
  );
  const third = letters[2];
  return third && has(third, MARK.damma) ? "u" : "i";
}

type WordContext = {
  isFirst: boolean;
  isLast: boolean;
  /** Последняя гласная прошлого слова: от неё зависит лам в слове «Аллах». */
  previousVowel: Vowel | null;
};

function buildSegments(clusters: Cluster[], ctx: WordContext): Segment[] {
  const out: Segment[] = [];
  let afterArticle = false;

  const lengthen = () => {
    const last = out.at(-1);
    if (!last || last.tanwin) return;
    last.vowel ??= "a"; // 11:41, буква с ималей не имеет фатхи
    last.long = true;
  };

  const pushConsonant = (sound: string, cluster: Cluster, options: { double: boolean }) => {
    const tanwin = vowelOf(cluster, TANWINS);
    const isSmall = has(cluster, MARK.smallWaw) || has(cluster, MARK.smallYeh);
    out.push(
      segment(options.double ? sound + sound : sound, {
        heavy: HEAVY.has(cluster.base),
        vowel: tanwin ?? vowelOf(cluster, SHORT_VOWELS),
        long: has(cluster, MARK.daggerAlif) || isSmall,
        tanwin: tanwin !== null,
        smallAfterHa: isSmall && cluster.base === HA,
      }),
    );
  };

  clusters.forEach((cluster, i) => {
    const { base } = cluster;
    const next = clusters[i + 1];
    const previous = out.at(-1);
    const double = has(cluster, MARK.shadda) && i > 0 && !afterArticle;
    afterArticle = false;

    if (isSilent(cluster)) {
      const isPauseAlif = has(cluster, MARK.silentUnlessPause) && ctx.isLast && !next;
      if (isPauseAlif) lengthen();
      return;
    }

    if (base === ALIF_WASLA) {
      if (i === 0 && ctx.isFirst) out.push(segment(initialWaslaVowel(clusters)));
      return;
    }

    if (base === LAM && clusters[i - 1]?.base === ALIF_WASLA) {
      const kind = waslaKind(clusters, i - 1);
      if (kind === "allah") return;
      if (kind === "article") {
        if (has(cluster, MARK.shadda)) {
          out.push(segment("l-"));
          pushConsonant("l", cluster, { double: false });
        } else if (next && isBare(cluster) && has(next, MARK.shadda)) {
          out.push(segment(`${CONSONANTS[next.base]}-`));
          afterArticle = true;
        } else {
          // 49:11: лам артикля получает кясру перед второй соединительной хамзой.
          out.push(segment(has(cluster, MARK.kasra) ? "li-" : "l-"));
        }
        return;
      }
    }

    if (isAllahLam(clusters, i)) {
      const before = previous ? previous.vowel : ctx.previousVowel;
      out.push(segment("ll", { vowel: "a", long: true, heavy: before !== "i" }));
      return;
    }

    if (base === TATWEEL) {
      const hasVowel = vowelOf(cluster, SHORT_VOWELS) !== null;
      if (has(cluster, MARK.hamzaAbove)) pushConsonant(HAMZA_SOUND, cluster, { double });
      else if (has(cluster, MARK.smallHighNoon)) out.push(segment("n"));
      else if (has(cluster, MARK.smallHighYeh) && hasVowel) pushConsonant("y", cluster, { double });
      else if (/[\u0670\u06E5-\u06E7]/.test(cluster.marks)) lengthen();
      return;
    }

    if (base === ALIF) {
      lengthen();
      return;
    }

    if (has(cluster, MARK.daggerAlif) && !has(cluster, MARK.fatha)) {
      lengthen(); // ى и و только несут малый алиф
      return;
    }

    if (isBare(cluster)) {
      if (base === ALIF_MAKSURA && previous?.vowel === "a") {
        lengthen(); // после танвина ничего не меняет
        return;
      }
      if ((base === YA || base === ALIF_MAKSURA) && previous?.vowel === "i") {
        lengthen();
        return;
      }
      if (base === WAW && previous?.vowel === "u") {
        lengthen();
        return;
      }
      if (next && has(next, MARK.shadda)) return; // правило 5
    }

    const sound = CONSONANTS[base];
    if (sound === undefined) throw new Error(`Нет соответствия для буквы «${base}»`);

    if (has(cluster, MARK.hamzaAbove)) {
      // 2:72: хамза с сукуном стоит на малом алифе после буквы с фатхой.
      const own = { base, marks: cluster.marks.replace(MARK.daggerAlif, "") };
      pushConsonant(sound, own, { double });
      out.push(segment(HAMZA_SOUND));
      return;
    }
    if (has(cluster, MARK.smallYeh) && has(cluster, MARK.fatha)) {
      // 27:36: малая йа с фатхой читается как согласная.
      pushConsonant(sound, { base, marks: MARK.kasra }, { double });
      out.push(segment("y", { vowel: "a" }));
      return;
    }
    pushConsonant(i === 0 && sound === HAMZA_SOUND ? "" : sound, cluster, { double });
  });
  return out;
}

/** Правило 10: остановка в конце аята. */
function applyPause(segments: Segment[], clusters: Cluster[]) {
  const last = segments.at(-1);
  if (!last) return;
  if (clusters.at(-1)?.base === TA_MARBUTA) {
    last.lead = "h";
    last.vowel = null;
    last.tanwin = false;
  } else if (last.tanwin && last.vowel === "a") {
    last.tanwin = false;
    last.long = true;
  } else if (last.tanwin || !last.long || last.smallAfterHa) {
    last.tanwin = false;
    last.vowel = null;
  }
  const previous = segments.at(-2);
  if (last.lead === "y" && last.vowel === null && previous?.vowel === "i" && !previous.long) {
    segments.pop(); // «iy» без гласной после себя звучит как долгая «ī»
    previous.long = true;
  }
}

function render({ lead, heavy, vowel, long, tanwin }: Segment): string {
  if (vowel === null) return lead;
  const letter = vowel === "a" && !heavy ? "ə" : vowel;
  return lead + letter + (long ? "\u0304" : "") + (tanwin ? "n" : "");
}

/**
 * Транскрипция аята по правилам раздела 5.3 ТЗ.
 * Возвращает ровно столько же элементов, сколько слов на входе.
 */
export function transliterateAyah(
  words: string[],
  { surah, ayah, mode }: { surah: number; ayah: number; mode: Mode },
): string[] {
  let previousVowel: Vowel | null = null;
  return words.map((word, i) => {
    const muqattaat = i === 0 ? lookupMuqattaat(word, surah, ayah) : null;
    let full = muqattaat;
    if (full === null) {
      const clusters = parseClusters(word);
      const isLast = i === words.length - 1;
      const segments = buildSegments(clusters, { isFirst: i === 0, isLast, previousVowel });
      const last = segments.at(-1);
      if (isLast) {
        applyPause(segments, clusters);
      } else if (last && words[i + 1]?.startsWith(ALIF_WASLA)) {
        // Правило 9
        if (last.tanwin) segments.push(segment("", { vowel: "i" }));
        else last.long = false;
      }
      previousVowel = segments.at(-1)?.vowel ?? null;
      full = segments.map(render).join("");
    }
    full = full.normalize("NFC");
    return mode === "simple" ? toSimple(full) : full;
  });
}
