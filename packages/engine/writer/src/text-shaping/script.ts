/**
 * Which writing system a character belongs to, and how to cut a string into
 * runs of one system each.
 *
 * This is the first half of making the editor usable outside Western Europe.
 * A PDF font resource maps byte codes to glyphs in *one* font programme, so a
 * line reading "Contact 田中さん" cannot be drawn with a single font unless
 * that font happens to contain both — and no font contains everything. The
 * text has to be cut into runs first, and each run given a font that covers it.
 *
 * The table below is deliberately coarse. It is not a Unicode script property
 * database — that is ~1,500 ranges and would be a data dependency. It is the
 * set of distinctions that change which *font file* we need, which is a much
 * smaller question: Serbian and Russian share a font, Hindi and Marathi share a
 * font, and every European language that fits in Latin shares one.
 */

/**
 * A writing system, only as finely as the choice of font file needs: Serbian
 * and Russian are both `cyrillic`, Hindi and Marathi both `devanagari`.
 * `common` is spaces, digits, most punctuation and anything unlisted —
 * characters that take the font of the text around them.
 */
export type Script =
  | "latin"
  | "cyrillic"
  | "greek"
  | "arabic"
  | "hebrew"
  | "devanagari"
  | "bengali"
  | "gurmukhi"
  | "gujarati"
  | "oriya"
  | "tamil"
  | "telugu"
  | "kannada"
  | "malayalam"
  | "sinhala"
  | "thai"
  | "lao"
  | "khmer"
  | "myanmar"
  | "georgian"
  | "armenian"
  | "ethiopic"
  | "han"
  | "kana"
  | "hangul"
  | "common";

type Range = readonly [start: number, end: number, script: Script];

/**
 * Ordered by code point; `scriptOf` binary-searches it.
 *
 * `common` means "takes the surrounding run's font": digits, spaces and most
 * punctuation exist in every font we ship, so assigning them a script of their
 * own would shred a line into alternating runs and lose kerning across every
 * space. See `segmentByScript`.
 */
const RANGES: readonly Range[] = [
  [0x0000, 0x0040, "common"], // controls, space, digits, punctuation
  [0x0041, 0x005a, "latin"],
  [0x005b, 0x0060, "common"],
  [0x0061, 0x007a, "latin"],
  [0x007b, 0x00bf, "common"],
  [0x00c0, 0x024f, "latin"], // Latin-1 Supplement + Extended-A/B
  [0x0250, 0x02ff, "common"], // IPA, spacing modifiers
  [0x0370, 0x03ff, "greek"],
  [0x0400, 0x052f, "cyrillic"],
  [0x0530, 0x058f, "armenian"],
  [0x0590, 0x05ff, "hebrew"],
  [0x0600, 0x06ff, "arabic"],
  [0x0700, 0x074f, "arabic"], // Syriac — Noto Sans Arabic does not cover it,
  [0x0750, 0x077f, "arabic"], // but the fallback chain handles the miss.
  [0x0780, 0x07bf, "arabic"], // Thaana
  [0x0900, 0x097f, "devanagari"],
  [0x0980, 0x09ff, "bengali"],
  [0x0a00, 0x0a7f, "gurmukhi"],
  [0x0a80, 0x0aff, "gujarati"],
  [0x0b00, 0x0b7f, "oriya"],
  [0x0b80, 0x0bff, "tamil"],
  [0x0c00, 0x0c7f, "telugu"],
  [0x0c80, 0x0cff, "kannada"],
  [0x0d00, 0x0d7f, "malayalam"],
  [0x0d80, 0x0dff, "sinhala"],
  [0x0e00, 0x0e7f, "thai"],
  [0x0e80, 0x0eff, "lao"],
  [0x10a0, 0x10ff, "georgian"],
  [0x1100, 0x11ff, "hangul"], // Jamo
  [0x1200, 0x139f, "ethiopic"],
  [0x1780, 0x17ff, "khmer"],
  [0x1e00, 0x1eff, "latin"], // Latin Extended Additional — Vietnamese
  [0x1f00, 0x1fff, "greek"], // Greek Extended
  [0x2000, 0x2bff, "common"], // punctuation, symbols, arrows, maths
  [0x2c80, 0x2cff, "ethiopic"], // Coptic sits with Ethiopic in our catalogue
  [0x2d00, 0x2d2f, "georgian"],
  [0x2e80, 0x2fff, "han"], // radicals
  [0x3000, 0x303f, "common"], // CJK punctuation — shared by Han/Kana/Hangul
  [0x3040, 0x30ff, "kana"],
  [0x3100, 0x312f, "han"], // Bopomofo
  [0x3130, 0x318f, "hangul"],
  [0x31f0, 0x31ff, "kana"],
  [0x3200, 0x4dbf, "han"],
  [0x4e00, 0x9fff, "han"],
  [0xa000, 0xa4cf, "han"], // Yi
  [0xa980, 0xa9df, "myanmar"], // Javanese sits nearest Myanmar; see note above
  [0xaa60, 0xaa7f, "myanmar"],
  [0xac00, 0xd7af, "hangul"],
  [0xf900, 0xfaff, "han"], // compatibility ideographs
  [0xfb00, 0xfb4f, "hebrew"], // alphabetic presentation forms
  [0xfb50, 0xfdff, "arabic"], // Arabic presentation forms A
  [0xfe70, 0xfeff, "arabic"], // Arabic presentation forms B
  [0xff00, 0xffef, "common"], // halfwidth/fullwidth forms
  [0x1000, 0x109f, "myanmar"],
  [0x20000, 0x3ffff, "han"], // CJK Extension B and beyond
];

const SORTED: readonly Range[] = [...RANGES].sort((a, b) => a[0] - b[0]);

/** The script of one code point. Unassigned ranges answer `common`. */
export function scriptOf(codePoint: number): Script {
  let lo = 0;
  let hi = SORTED.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const range = SORTED[mid];
    if (!range) break;
    if (codePoint < range[0]) hi = mid - 1;
    else if (codePoint > range[1]) lo = mid + 1;
    else return range[2];
  }
  return "common";
}

/** Scripts that read right to left. */
const RTL: ReadonlySet<Script> = new Set<Script>(["arabic", "hebrew"]);

/** Whether a script is written right to left — here, Arabic and Hebrew. */
export const isRtlScript = (script: Script): boolean => RTL.has(script);

/**
 * Scripts whose glyphs are reordered, joined or stacked by the font's own
 * OpenType tables rather than laid out one after another.
 *
 * We do not implement any of that — fontkit does, inside pdf-lib's embedder.
 * The flag exists so the *editor* knows it must not do naive per-character
 * work on such a run: no per-glyph hit-testing, no splitting a cluster to
 * insert a caret. Getting that wrong turns "नमस्ते" into nonsense on screen
 * even when the exported file is correct.
 */
const COMPLEX: ReadonlySet<Script> = new Set<Script>([
  "arabic",
  "devanagari",
  "bengali",
  "gurmukhi",
  "gujarati",
  "oriya",
  "tamil",
  "telugu",
  "kannada",
  "malayalam",
  "sinhala",
  "thai",
  "lao",
  "khmer",
  "myanmar",
]);

/**
 * Whether the font's own tables reorder, join or stack the script's glyphs
 * (Arabic, the Indic scripts, Sinhala, Thai, Lao, Khmer, Myanmar), so the
 * editor must not split it or hit-test it one character at a time.
 */
export const isComplexScript = (script: Script): boolean => COMPLEX.has(script);

/** Scripts that may be broken between any two characters. */
const BREAK_ANYWHERE: ReadonlySet<Script> = new Set<Script>([
  "han",
  "kana",
  "thai",
  "lao",
  "khmer",
  "myanmar",
]);

/**
 * Whether the script is written without spaces between words (Han, kana,
 * Thai, Lao, Khmer, Myanmar), so a line may break inside a run of it: between
 * characters for Han and kana, between words for the rest — see
 * `breakOpportunities`.
 */
export const breaksAnywhere = (script: Script): boolean => BREAK_ANYWHERE.has(script);

/** A maximal stretch of one script, as `segmentByScript` cuts it. */
export type ScriptRun = {
  readonly script: Script;
  readonly text: string;
  /** Offset of the run's first code unit in the original string. */
  readonly start: number;
};

/**
 * Cuts text into maximal runs of a single script.
 *
 * `common` characters attach to the run in progress rather than starting one,
 * so "Hello, 世界" is two runs and not five. A leading stretch of `common` with
 * nothing before it — a line starting with a quotation mark — attaches forward
 * to whatever follows instead, because a font chosen for a space is a font
 * chosen at random.
 */
export function segmentByScript(text: string): ScriptRun[] {
  if (text.length === 0) return [];

  const runs: ScriptRun[] = [];
  let currentScript: Script | null = null;
  let start = 0;
  let index = 0;

  for (const character of text) {
    const script = scriptOf(character.codePointAt(0) ?? 0);

    // A run that has only seen shared characters has not committed to a script
    // yet, so the first real one claims it rather than starting a new run.
    // Without the `currentScript !== "common"` guard, «Привет» became two runs
    // and the opening quotation mark got a font of its own.
    if (
      script !== "common" &&
      currentScript !== null &&
      currentScript !== "common" &&
      script !== currentScript
    ) {
      runs.push({ script: currentScript, text: text.slice(start, index), start });
      start = index;
      currentScript = script;
    } else if (currentScript === null || currentScript === "common") {
      // Either the first run, or a run that has only seen shared characters so
      // far and can still be claimed by the first real script to appear.
      if (script !== "common") currentScript = script;
      else if (currentScript === null) currentScript = "common";
    }

    index += character.length;
  }

  runs.push({
    script: currentScript ?? "common",
    text: text.slice(start),
    start,
  });

  return runs.filter((run) => run.text.length > 0);
}

/** Every script present in a string, in first-appearance order. */
export function scriptsIn(text: string): Script[] {
  const seen = new Set<Script>();
  const order: Script[] = [];
  for (const character of text) {
    const script = scriptOf(character.codePointAt(0) ?? 0);
    if (script === "common" || seen.has(script)) continue;
    seen.add(script);
    order.push(script);
  }
  return order;
}
