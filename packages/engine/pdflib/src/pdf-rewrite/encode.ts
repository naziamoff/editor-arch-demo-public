import { type FontEncoding, encodeLiteralString } from "../pdf-syntax";
import {
  isRtlScript,
  scriptOf,
  visualSegments,
  winAnsiCanEncode,
  type Script,
} from "../text-shaping";
import { type RewriteInput, type TextSlot } from "./types";

/**
 * The content of a `TJ` array for one line of text.
 *
 * With no adjustment, one literal string. With one, the line is cut after
 * every space and the adjustment written between the pieces as a negative
 * number — a negative `TJ` entry moves the next glyph *right* by that many
 * thousandths of the rendered size, which is how a justified line gets its
 * word gaps back after its words changed. Null when the encoder refuses a
 * character, so the caller can try the fallback face.
 */
export function arrayContent(
  encode: (text: string) => Uint8Array | null,
  text: string,
  adjustEm: number
): string | null {
  const literal = (piece: string): string | null => {
    const bytes = encode(piece);
    return bytes ? latin1Of(encodeLiteralString(bytes)) : null;
  };
  const step = Math.round(adjustEm * 1000);
  if (step === 0) return literal(text);

  const pieces = text.split(/(?<= )/).filter((piece) => piece.length > 0);
  const parts: string[] = [];
  for (const piece of pieces) {
    const part = literal(piece);
    if (part === null) return null;
    parts.push(part);
  }
  return parts.join(`${-step}`);
}

export const latin1Of = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => String.fromCharCode(b)).join("");

/**
 * Scripts whose letters a face joins, reorders or stacks.
 *
 * Their text is never written letter by letter. A document's codes for them
 * are the shaped glyphs — Arabic's joined forms, Devanagari's conjuncts and
 * pre-posed vowel signs, Khmer's stacked consonants — and no letter maps back
 * to one glyph: set one code per letter, and "नमस्ते" comes out as its parts
 * in the wrong order. So their text goes to `input.substitute`, which shapes
 * it whole in a face that has the letters. Thai and Lao are not here: their
 * letters are encoded in the order they are drawn, one glyph each.
 */
const SHAPED: ReadonlySet<Script> = new Set<Script>([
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
  "khmer",
  "myanmar",
]);

/** Characters that turn to face the way a right-to-left line reads. */
const MIRRORED: Readonly<Record<string, string>> = {
  "(": ")",
  ")": "(",
  "[": "]",
  "]": "[",
  "{": "}",
  "}": "{",
  "<": ">",
  ">": "<",
  "«": "»",
  "»": "«",
};

/** The script a cluster belongs to: its first character that has one. */
function clusterScript(cluster: string): Script {
  for (const character of cluster) {
    const script = scriptOf(character.codePointAt(0) ?? 0);
    if (script !== "common") return script;
  }
  return "common";
}

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

/** A letter and the marks on it, never parted: a font switch between them is a dotted circle. */
function clustersOf(text: string): string[] {
  if (!segmenter) return [...text];
  return [...segmenter.segment(text)].map((segment) => segment.segment);
}

const hasRtl = (text: string): boolean =>
  [...text].some((c) => isRtlScript(scriptOf(c.codePointAt(0) ?? 0)));

/**
 * Whether `text` can be written one character after another, in the order it
 * is typed: no shaped script and nothing that reads right to left. The
 * in-place fast path is only for such text; anything else is set piece by
 * piece by `fallbackBody`, in the order it is drawn.
 */
export function setInOrder(text: string): boolean {
  for (const character of text) {
    const script = scriptOf(character.codePointAt(0) ?? 0);
    if (SHAPED.has(script) || isRtlScript(script)) return false;
  }
  return true;
}

/**
 * Text in the order its glyphs are drawn, left to right: right-to-left runs
 * reversed letter by letter, their brackets turned. What a right-to-left
 * line's codes spell, read straight off the file.
 */
export function drawnOrder(text: string): string {
  if (!hasRtl(text)) return text;
  return visualSegments(text)
    .map((segment) =>
      segment.direction === "rtl"
        ? clustersOf(segment.text)
            .reverse()
            .map((cluster) => MIRRORED[cluster] ?? cluster)
            .join("")
        : segment.text
    )
    .join("");
}

type How = "own" | "standard" | "substitute";
type Piece = { text: string; how: How; script: Script };

/**
 * A text-showing instruction whose text the document's own face cannot set
 * as it stands — for some of its characters, or for its direction.
 *
 * The switch is made per letter, not per line. docs/fidelity-states.md
 * promises a fallback *for the missing glyphs*; a whole line re-set in
 * Helvetica because one "k" was typed into a font that never used one is a
 * different, much larger change than the user made. So the replacement is
 * cut into pieces, each shown in the face that can: the document's own; the
 * standard face for letters WinAnsi holds; and for everything else the
 * substitute the caller supplies — a face for the letters' script, shaped. A
 * letter is never parted from its marks, and a shaped script's words go to
 * the substitute whole. The original face is restored at the end so nothing
 * after the instruction is affected.
 *
 * Right-to-left text is set in the order it is drawn: segments in visual
 * order, and inside a right-to-left one the pieces from its end, each
 * letter-by-letter piece reversed and its brackets turned. Shaped pieces go
 * to the substitute in reading order, which lays them out itself.
 *
 * Null when a piece cannot be set in any face, which the caller reports
 * rather than papering over.
 */
export function fallbackBody(
  slot: TextSlot,
  text: string,
  input: RewriteInput,
  own: FontEncoding | undefined,
  adjustEm = 0,
  /** The size in force, when a restyle has changed it from the slot's own. */
  sizeInForce?: number
): string | null {
  const size = sizeInForce ?? (slot.fontSize || 12);
  const ownEncodes = (piece: string): boolean =>
    own?.complete === true &&
    slot.fontName.length > 0 &&
    [...piece].every((character) => own.encode(character) !== null);

  const howOf = (cluster: string, script: Script): How => {
    if (!SHAPED.has(script) && ownEncodes(cluster)) return "own";
    if (
      !SHAPED.has(script) &&
      [...cluster].every((character) =>
        winAnsiCanEncode(character.codePointAt(0) ?? 0)
      ) &&
      input.encodeFallback(cluster) !== null
    ) {
      return "standard";
    }
    return input.substitute ? "substitute" : "standard";
  };

  /*
   * A right-to-left line that needs another face for any of its letters is
   * set in that face throughout its right-to-left stretches. Split between
   * two faces, a line reads back as pieces in the wrong order in any reader
   * that breaks text where the face changes — pdf.js among them — and the
   * next edit would open it scrambled.
   */
  const rtlInSubstitute =
    input.substitute !== undefined &&
    hasRtl(text) &&
    clustersOf(text).some((cluster) => {
      const script = clusterScript(cluster);
      return isRtlScript(script) && howOf(cluster, script) === "substitute";
    });

  /** Pieces of a stretch of text, in reading order. */
  const piecesOf = (stretch: string, rtl = false): Piece[] => {
    const pieces: Piece[] = [];
    for (const cluster of clustersOf(stretch)) {
      const script = clusterScript(cluster);
      const how =
        rtl && rtlInSubstitute && (isRtlScript(script) || script === "common")
          ? "substitute"
          : howOf(cluster, script);
      const last = pieces[pieces.length - 1];
      // One piece per face: a substitute is chosen by script, so a change of
      // script starts a new one; spaces and digits ride with what they follow.
      if (
        last &&
        last.how === how &&
        (how !== "substitute" || script === "common" || last.script === script)
      ) {
        last.text += cluster;
      } else if (
        last &&
        how === "substitute" &&
        last.how === how &&
        last.script === "common"
      ) {
        last.text += cluster;
        last.script = script;
      } else {
        pieces.push({ text: cluster, how, script });
      }
    }
    return pieces;
  };

  // Pieces in the order they are drawn, left to right.
  const drawn: { piece: Piece; rtl: boolean }[] = [];
  if (hasRtl(text)) {
    for (const segment of visualSegments(text)) {
      const rtl = segment.direction === "rtl";
      const pieces = piecesOf(segment.text, rtl);
      for (const piece of rtl ? pieces.reverse() : pieces) drawn.push({ piece, rtl });
    }
  } else {
    for (const piece of piecesOf(text)) drawn.push({ piece, rtl: false });
  }

  const fallbackFont = input.fallbackFor?.(slot.fontName) ?? input.fallbackFontName;
  let inForce = slot.fontName;
  const parts: string[] = [];
  const show = (font: string, content: string, array: boolean) => {
    const switching = font !== inForce;
    inForce = font;
    const shown = array ? `[${content}] TJ` : `${content} Tj`;
    parts.push(`${switching ? `/${font} ${size} Tf ` : ""}${shown}`);
  };

  for (const { piece, rtl } of drawn) {
    if (piece.how === "substitute") {
      // Handed over in reading order: the substitute shapes it and lays it
      // out as drawn, right to left included, a justified line's word gaps
      // with it.
      const set = input.substitute?.(piece.text, piece.script, slot.fontName, {
        size,
        rise: slot.rise,
        spaceEm: adjustEm,
      });
      if (!set) return null;
      const switching = set.font !== inForce;
      inForce = set.font;
      parts.push(`${switching ? `/${set.font} ${size} Tf ` : ""}${set.operators}`);
      continue;
    }
    // Letter by letter: reversed and turned, when it runs right to left.
    const text = rtl
      ? clustersOf(piece.text)
          .reverse()
          .map((cluster) => MIRRORED[cluster] ?? cluster)
          .join("")
      : piece.text;
    const encode =
      piece.how === "own"
        ? (part: string) => own?.encode(part) ?? null
        : input.encodeFallback;
    const content = arrayContent(encode, text, adjustEm);
    if (content === null) return null;
    if (piece.how !== "own") input.onFallback?.(slot.fontName);
    show(piece.how === "own" ? slot.fontName : fallbackFont, content, adjustEm !== 0);
  }
  if (parts.length === 0) return null;

  const restore =
    inForce !== slot.fontName && slot.fontName ? ` /${slot.fontName} ${size} Tf` : "";
  return parts.join(" ") + restore;
}

export const bytesOf = (text: string): Uint8Array =>
  Uint8Array.from(text, (c) => c.charCodeAt(0) & 0xff);
