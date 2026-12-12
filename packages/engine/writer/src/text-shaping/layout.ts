import { visualSegments, baseDirection, type Direction } from "./bidi";
import { resolveFamily, winAnsiCovers, type FontFamilyId } from "./catalogue";
import { breaksAnywhere, scriptOf, segmentByScript, type Script } from "./script";

/**
 * Turning a string plus a box into positioned, font-tagged pieces.
 *
 * The whole point of doing this here rather than inside the exporter is that
 * *nothing* in this file knows what a PDF is. It asks a caller-supplied
 * function how wide a piece of text is and arranges the answers, so the
 * export lays out added text with the font metrics of the very faces it
 * embeds. (The editor's on-screen text box is wrapped by the browser's CSS,
 * not by this code, so the two can break a long line differently.)
 *
 * It also means the hard parts are testable in Node with a fake measurer:
 * a line break in the wrong place is an arithmetic bug, and arithmetic bugs
 * should not require a rendering engine to catch.
 */

/** Either a built-in PDF font or one of the catalogue's files. */
export type ResolvedFont =
  | { readonly kind: "standard"; readonly bold: boolean; readonly italic: boolean }
  | {
      readonly kind: "embedded";
      readonly family: FontFamilyId;
      readonly bold: boolean;
      readonly italic: boolean;
    };

/**
 * How wide `text` is in `font` at `size`, answered by the caller. Any unit
 * works if `size`, `maxWidth` and `lineHeight` share it; the exporter's
 * (`FontBook.measure` in pdf-compose) answers in points. Called many times
 * per layout, so it should be fast — caching is the caller's.
 */
export type Measure = (text: string, font: ResolvedFont, size: number) => number;

/**
 * Where a line sits in the box. Physical, not logical: `start` is the left
 * edge and `end` the right, whatever the direction. When `align` is absent, a
 * right-to-left paragraph takes `end` and any other `start`.
 */
export type Align = "start" | "center" | "end";

/**
 * How `layoutText` and `wrapLines` set a string. `size`, `maxWidth` and
 * `lineHeight` share the measurer's unit; `lineHeight` defaults to 1.25 times
 * `size`. `bold` and `italic` reach the measurer in each run's `ResolvedFont`.
 */
export type LayoutOptions = {
  readonly size: number;
  /** Absent means a single line that never wraps. */
  readonly maxWidth?: number;
  readonly lineHeight?: number;
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly align?: Align;
  /** Overrides the direction the text itself implies. */
  readonly direction?: Direction;
  /** `ja`, `zh-TW`, `ko` … disambiguates which Han font to use. */
  readonly languageHint?: string;
};

/**
 * A positioned piece of a line, in one font and one direction. Runs come in
 * visual order, left to right; their `text` stays in logical order (see
 * `VisualSegment`).
 */
export type PlacedRun = {
  readonly text: string;
  readonly font: ResolvedFont;
  readonly script: Script;
  /** Offset from the line's left edge. */
  readonly x: number;
  readonly width: number;
  readonly direction: Direction;
};

/**
 * One wrapped line. `width` is what its runs measure, before alignment; the
 * first line's baseline sits 0.8 times `size` below the top of the box.
 */
export type LayoutLine = {
  readonly runs: readonly PlacedRun[];
  readonly width: number;
  /** Offset of the line's baseline below the top of the box. */
  readonly baseline: number;
};

/**
 * What `layoutText` returns. `width` is the widest line, not `maxWidth`;
 * `height` is the number of lines times the line height; `direction` is the
 * paragraph's.
 */
export type Layout = {
  readonly lines: readonly LayoutLine[];
  readonly width: number;
  readonly height: number;
  readonly direction: Direction;
  /** Every embedded family the layout needs, deduplicated. */
  readonly families: readonly FontFamilyId[];
};

/**
 * The font for one script run.
 *
 * Latin text that WinAnsi can encode keeps the built-in font: no download, no
 * embedded font programme, a few hundred bytes in the output. Everything else
 * — including Polish and Turkish, which are "Latin" but not WinAnsi — takes a
 * catalogue font.
 */
export function fontFor(
  text: string,
  script: Script,
  options: LayoutOptions
): ResolvedFont {
  const bold = options.bold ?? false;
  const italic = options.italic ?? false;
  if (script === "common" || script === "latin") {
    if (winAnsiCovers(text)) return { kind: "standard", bold, italic };
  }
  return {
    kind: "embedded",
    family: resolveFamily(script, options.languageHint),
    bold,
    italic,
  };
}

// ---------------------------------------------------------------------------
// Line breaking
// ---------------------------------------------------------------------------

/**
 * The positions where a line may be broken, as offsets into `text`.
 *
 * Two rules, and the second is the one that matters outside Europe: Latin-like
 * text breaks after spaces and hyphens, while Chinese, Japanese, Thai, Khmer,
 * Lao and Burmese have no spaces and break between almost any two characters.
 * A wrapper that only knows about spaces renders a Japanese paragraph as one
 * enormous line running off the page — which is exactly what every naive PDF
 * text box does.
 *
 * Thai, Lao, Khmer and Burmese break between words, which only a dictionary
 * knows: the browser's own, through `Intl.Segmenter`, the one it breaks their
 * lines with on the page — so a text box wraps where its preview does.
 * Chinese and Japanese break between any two characters, but never before
 * closing punctuation or after opening punctuation (`mayStartLine`,
 * `mayEndLine`). Breaking a combining mark off its base would be worse than
 * any of it, so marks never start a line.
 */
export function breakOpportunities(text: string): number[] {
  const characters = [...text];
  const stops: number[] = [];
  let offset = 0;
  const words = wordStarts(text);

  for (let i = 0; i < characters.length; i++) {
    const character = characters[i] as string;
    offset += character.length;
    const next = characters[i + 1];
    if (next === undefined) continue;

    const script = scriptOf(character.codePointAt(0) ?? 0);
    const nextScript = scriptOf(next.codePointAt(0) ?? 0);

    if (character === " " || character === "\t") {
      stops.push(offset);
      continue;
    }
    if (character === "-" || character === "–" || character === "—") {
      stops.push(offset);
      continue;
    }
    // A mark, or anything that is not a letter of its own, stays with what it
    // follows. Non-spacing marks live in the ranges the bidi table calls NSM;
    // here it is enough to refuse a break *before* a combining character.
    const nextCode = next.codePointAt(0) ?? 0;
    if (isCombining(nextCode)) continue;

    if (!mayStartLine(next) || !mayEndLine(character)) continue;
    if (breaksAnywhere(script) && breaksAnywhere(nextScript)) {
      // Between two letters of a script with a dictionary, only between words.
      if (
        !DICTIONARY.has(script) ||
        !DICTIONARY.has(nextScript) ||
        !words ||
        words.has(offset)
      ) {
        stops.push(offset);
      }
    } else if (breaksAnywhere(script) !== breaksAnywhere(nextScript)) stops.push(offset);
  }

  return stops;
}

/** Scripts written without spaces whose words only a dictionary can find. */
const DICTIONARY: ReadonlySet<Script> = new Set<Script>([
  "thai",
  "lao",
  "khmer",
  "myanmar",
]);

let wordSegmenter: Intl.Segmenter | null | undefined;

/** Where each word of `text` starts, by the runtime's dictionaries; null without them. */
function wordStarts(text: string): Set<number> | null {
  if (wordSegmenter === undefined) {
    wordSegmenter =
      typeof Intl.Segmenter === "function"
        ? new Intl.Segmenter(undefined, { granularity: "word" })
        : null;
  }
  if (!wordSegmenter) return null;
  return new Set([...wordSegmenter.segment(text)].map((segment) => segment.index));
}

/** Closing punctuation, marks and small kana: never the first thing on a line. */
const NO_LINE_START =
  /^[\p{M}\p{Pe}\p{Pf}、。，．,.:;：；？！?!…‥・％%ー々ゝゞヽヾぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]/u;
/** Opening punctuation: never the last thing on a line. */
const NO_LINE_END = /[\p{Ps}\p{Pi}]$/u;

/** Whether a line may begin with `text`. */
export const mayStartLine = (text: string): boolean => !NO_LINE_START.test(text);
/** Whether a line may end with `text`. */
export const mayEndLine = (text: string): boolean => !NO_LINE_END.test(text);

function isCombining(cp: number): boolean {
  return (
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x0483 && cp <= 0x0489) ||
    (cp >= 0x0591 && cp <= 0x05c7) ||
    (cp >= 0x0610 && cp <= 0x061a) ||
    (cp >= 0x064b && cp <= 0x065f) ||
    cp === 0x0670 ||
    (cp >= 0x06d6 && cp <= 0x06ed) ||
    (cp >= 0x0900 && cp <= 0x0903) ||
    (cp >= 0x093a && cp <= 0x094f) ||
    (cp >= 0x0e31 && cp <= 0x0e3a) ||
    (cp >= 0x0e47 && cp <= 0x0e4e) ||
    (cp >= 0x200c && cp <= 0x200d) ||
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe00 && cp <= 0xfe0f)
  );
}

/** Width of a logical string, summed over its script runs. */
function widthOf(text: string, options: LayoutOptions, measure: Measure): number {
  let total = 0;
  for (const run of segmentByScript(text)) {
    total += measure(run.text, fontFor(run.text, run.script, options), options.size);
  }
  return total;
}

/**
 * Greedy wrap: take the furthest break that still fits.
 *
 * Greedy rather than Knuth–Plass because the editor re-lays-out on every
 * keystroke and the user is watching. Optimal paragraph breaking would be
 * better typography and worse interaction, and the text boxes here are short.
 */
export function wrapLines(
  text: string,
  options: LayoutOptions,
  measure: Measure
): string[] {
  const paragraphs = text.split("\n");
  const maxWidth = options.maxWidth;
  if (maxWidth === undefined || maxWidth <= 0) return paragraphs;

  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (paragraph.length === 0) {
      lines.push("");
      continue;
    }
    const stops = breakOpportunities(paragraph);
    let start = 0;

    // Where in `stops` the search begins; advances with `start` so the whole
    // list is never rescanned. Rescanning is what makes a naive wrapper
    // quadratic, and it only shows up in scripts that break between characters
    // — a Japanese paragraph has one break opportunity per character.
    let firstStop = 0;

    while (start < paragraph.length) {
      while (firstStop < stops.length && (stops[firstStop] as number) <= start) {
        firstStop++;
      }
      // The end of the paragraph is a break opportunity too. Leaving it out
      // means the last word can never join the line before it: every box
      // renders "Added by the" / "editor", which is wrong in every language
      // and stayed invisible until a line was short enough to fit whole.
      const candidates = [...stops.slice(firstStop), paragraph.length];

      const fits = (stop: number) =>
        widthOf(paragraph.slice(start, stop).trimEnd(), options, measure) <= maxWidth;

      // Binary search for the furthest break that still fits. Width grows with
      // length, so the predicate is monotonic and bisection is exact — and it
      // turns one measurement per candidate into one per doubling, which is the
      // difference between a responsive text box and a stalled one on a long
      // CJK paragraph.
      let lo = 0;
      let hi = candidates.length - 1;
      let chosen = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (fits(candidates[mid] as number)) {
          chosen = candidates[mid] as number;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }

      if (chosen < 0) {
        // Not even the first break fits — a single very long word, or a box
        // narrower than one syllable. Break by character rather than overflow,
        // which is the one case where breaking mid-word is the lesser evil.
        let low = start + 1;
        let high = paragraph.length;
        chosen = start + 1;
        while (low <= high) {
          const mid = (low + high) >> 1;
          if (widthOf(paragraph.slice(start, mid), options, measure) <= maxWidth) {
            chosen = mid;
            low = mid + 1;
          } else {
            high = mid - 1;
          }
        }
      }

      lines.push(paragraph.slice(start, chosen).replace(/\s+$/u, ""));
      start = chosen;
      while (paragraph[start] === " ") start++;
    }
  }

  return lines;
}

// ---------------------------------------------------------------------------
// Placement
// ---------------------------------------------------------------------------

/**
 * Places one line's runs left to right.
 *
 * Bidi runs first, so the pieces come back already in visual order; each piece
 * is then cut by script, because a single visual piece can still need two
 * fonts. For a right-to-left piece the script runs are emitted in reverse, so
 * a Hebrew word followed by an Arabic one inside the same right-to-left stretch
 * lands in the right places.
 *
 * Characters inside a run are never reordered. fontkit's shapers want logical
 * order and produce visual glyphs themselves; reversing here as well would
 * disconnect every Arabic letter.
 */
function placeLine(
  line: string,
  options: LayoutOptions,
  measure: Measure,
  paragraph: Direction
): { runs: PlacedRun[]; width: number } {
  const runs: PlacedRun[] = [];
  let x = 0;

  for (const segment of visualSegments(line, options.direction ?? paragraph)) {
    const pieces = segmentByScript(segment.text);
    const ordered = segment.direction === "rtl" ? [...pieces].reverse() : pieces;

    for (const piece of ordered) {
      const font = fontFor(piece.text, piece.script, options);
      const width = measure(piece.text, font, options.size);
      runs.push({
        text: piece.text,
        font,
        script: piece.script,
        x,
        width,
        direction: segment.direction,
      });
      x += width;
    }
  }

  return { runs, width: x };
}

/**
 * Wraps `text` to `maxWidth`, orders each line by the bidi algorithm, cuts it
 * by script, picks each piece's font (`fontFor`) and aligns the lines. Pure
 * arithmetic over `measure`: nothing here knows what a PDF is. The exporter
 * sets added text with it (`FontBook` in pdf-compose).
 */
export function layoutText(
  text: string,
  options: LayoutOptions,
  measure: Measure
): Layout {
  const paragraph = options.direction ?? baseDirection(text);
  const lineHeight = options.lineHeight ?? options.size * 1.25;
  const wrapped = wrapLines(text, options, measure);

  const placed = wrapped.map((line) => placeLine(line, options, measure, paragraph));
  const widest = placed.reduce((max, line) => Math.max(max, line.width), 0);
  const boxWidth = options.maxWidth ?? widest;
  const align = options.align ?? (paragraph === "rtl" ? "end" : "start");

  const lines: LayoutLine[] = placed.map((line, index) => {
    const slack = Math.max(0, boxWidth - line.width);
    const shift = align === "center" ? slack / 2 : align === "end" ? slack : 0;
    return {
      runs:
        shift === 0 ? line.runs : line.runs.map((run) => ({ ...run, x: run.x + shift })),
      width: line.width,
      // The first baseline sits one ascent below the top of the box. 0.8 of the
      // font size is the usual approximation and is within a point of the
      // real ascent for every font in the catalogue.
      baseline: index * lineHeight + options.size * 0.8,
    };
  });

  const families = new Set<FontFamilyId>();
  for (const line of lines) {
    for (const run of line.runs) {
      if (run.font.kind === "embedded") families.add(run.font.family);
    }
  }

  return {
    lines,
    width: widest,
    height: Math.max(lines.length, 1) * lineHeight,
    direction: paragraph,
    families: [...families],
  };
}
