import {
  PDFArray,
  PDFDict,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  type PDFContext,
  type PDFPage,
  type PDFRef,
  decodePDFRawStream,
} from "pdf-lib";
import { latin1, tokenise } from "./content-stream";
import { glyphAdvance, isVerticalFont } from "./font-widths";

/**
 * Per-font byte-code ↔ Unicode mapping.
 *
 * Rewriting a text run means decoding the operand bytes to compare against the
 * edit's `before`, then encoding the replacement back into the same codes. Get
 * this wrong and the rewrite produces mojibake that still passes a naive test,
 * so every path that cannot be answered exactly reports `complete: false` and
 * the page degrades honestly instead.
 */
export type FontEncoding = {
  readonly resourceName: string;
  readonly bytesPerCode: number;
  readonly composite: boolean;
  /** Written top to bottom: there is no one baseline to place a line by. */
  readonly vertical?: boolean;
  readonly complete: boolean;
  readonly source: "to-unicode" | "simple-encoding" | "none";
  decode(bytes: Uint8Array): string;
  /** null when some character of `text` has no code in this font. */
  encode(text: string): Uint8Array | null;
  /**
   * Each code in `bytes`: where its bytes are, and the text it stands for.
   *
   * What lets a show operator be cut between two characters — one word made
   * bold, the rest left alone — without re-encoding either half. Optional,
   * so an encoding that cannot say falls back to fixed-width steps.
   */
  codes?(bytes: Uint8Array): readonly { start: number; end: number; text: string }[];
  /**
   * How far `bytes` advance, in thousandths of text space, before character
   * spacing. Absent when the font's widths are not known.
   */
  advance?(bytes: Uint8Array): number;
};

// ---------------------------------------------------------------------------
// Standard simple-font encodings
// ---------------------------------------------------------------------------

const CP1252_HIGH = [
  0x20ac, 0x81, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160,
  0x2039, 0x0152, 0x8d, 0x017d, 0x8f, 0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022,
  0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x9d, 0x017e, 0x0178,
];

function winAnsi(): string[] {
  const table = new Array<string>(256).fill("");
  for (let c = 32; c <= 126; c++) table[c] = String.fromCharCode(c);
  CP1252_HIGH.forEach((cp, i) => {
    table[128 + i] = String.fromCodePoint(cp);
  });
  for (let c = 160; c <= 255; c++) table[c] = String.fromCharCode(c);
  return table;
}

const WIN_ANSI = winAnsi();

const MAC_ROMAN_HIGH =
  "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø" +
  "¿¡¬√ƒ≈∆«»… ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ";

function macRoman(): string[] {
  const table = new Array<string>(256).fill("");
  for (let c = 32; c <= 126; c++) table[c] = String.fromCharCode(c);
  for (let i = 0; i < MAC_ROMAN_HIGH.length && 128 + i < 256; i++) {
    table[128 + i] = MAC_ROMAN_HIGH[i] ?? "";
  }
  return table;
}

const MAC_ROMAN = macRoman();

/** StandardEncoding differs from WinAnsi mostly in the quote and high ranges. */
const STANDARD_OVERRIDES: Readonly<Record<number, string>> = {
  39: "’",
  96: "‘",
  164: "⁄",
  166: "ƒ",
  169: "'",
  170: "“",
  171: "«",
  172: "‹",
  173: "›",
  177: "–",
  180: "·",
  183: "•",
  184: "‚",
  185: "„",
  186: "”",
  187: "»",
  188: "…",
  189: "‰",
  208: "—",
};

function standardEncoding(): string[] {
  const table = [...WIN_ANSI];
  for (let c = 128; c < 256; c++) table[c] = "";
  for (const [code, ch] of Object.entries(STANDARD_OVERRIDES)) table[Number(code)] = ch;
  return table;
}

const STANDARD = standardEncoding();

const LETTER_NAMES = new Map<string, string>();
for (let c = 65; c <= 90; c++)
  LETTER_NAMES.set(String.fromCharCode(c), String.fromCharCode(c));
for (let c = 97; c <= 122; c++)
  LETTER_NAMES.set(String.fromCharCode(c), String.fromCharCode(c));
["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"].forEach(
  (name, i) => LETTER_NAMES.set(name, String(i))
);

const PUNCTUATION_NAMES: Readonly<Record<string, string>> = {
  space: " ",
  exclam: "!",
  quotedbl: '"',
  numbersign: "#",
  dollar: "$",
  percent: "%",
  ampersand: "&",
  quotesingle: "'",
  quoteright: "’",
  quoteleft: "‘",
  parenleft: "(",
  parenright: ")",
  asterisk: "*",
  plus: "+",
  comma: ",",
  hyphen: "-",
  period: ".",
  slash: "/",
  colon: ":",
  semicolon: ";",
  less: "<",
  equal: "=",
  greater: ">",
  question: "?",
  at: "@",
  bracketleft: "[",
  backslash: "\\",
  bracketright: "]",
  asciicircum: "^",
  underscore: "_",
  grave: "`",
  braceleft: "{",
  bar: "|",
  braceright: "}",
  asciitilde: "~",
  endash: "–",
  emdash: "—",
  quotedblleft: "“",
  quotedblright: "”",
  bullet: "•",
  ellipsis: "…",
  euro: "€",
  sterling: "£",
  degree: "°",
  nbspace: " ",
};

function glyphNameToUnicode(name: string): string | null {
  const letter = LETTER_NAMES.get(name);
  if (letter) return letter;
  const punctuation = PUNCTUATION_NAMES[name];
  if (punctuation) return punctuation;
  const uni = /^uni([0-9A-Fa-f]{4,6})$/.exec(name);
  if (uni?.[1]) return String.fromCodePoint(Number.parseInt(uni[1], 16));
  const u = /^u([0-9A-Fa-f]{4,6})$/.exec(name);
  if (u?.[1]) return String.fromCodePoint(Number.parseInt(u[1], 16));
  return null;
}

// ---------------------------------------------------------------------------
// ToUnicode CMaps
// ---------------------------------------------------------------------------

const hexToNumber = (bytes: Uint8Array): number => bytes.reduce((n, b) => n * 256 + b, 0);

/** UTF-16BE, which is what a bfchar/bfrange destination always is. */
function utf16be(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    out += String.fromCharCode(((bytes[i] ?? 0) << 8) | (bytes[i + 1] ?? 0));
  }
  if (bytes.length === 1) out += String.fromCharCode(bytes[0] ?? 0);
  return out;
}

/**
 * A parsed ToUnicode CMap: each character code and the text it stands for
 * (more than one character for a ligature), and the longest code it declares,
 * in bytes — 1 when it declares nothing.
 */
export type ToUnicodeMap = {
  readonly map: ReadonlyMap<number, string>;
  readonly bytesPerCode: number;
};

/**
 * Parses a ToUnicode CMap. Its lexical rules are the content-stream rules, so
 * the same tokeniser reads it: `endbfchar` and `endbfrange` arrive as
 * operators carrying every preceding hex string as operands.
 */
export function parseToUnicode(bytes: Uint8Array): ToUnicodeMap {
  const map = new Map<number, string>();
  let bytesPerCode = 0;

  for (const instruction of tokenise(bytes)) {
    const operands = instruction.operands;
    if (instruction.operator === "endcodespacerange") {
      const first = operands.find((t) => t.kind === "hexstring");
      if (first?.bytes) bytesPerCode = Math.max(bytesPerCode, first.bytes.length);
      continue;
    }
    if (instruction.operator === "endbfchar") {
      const hex = operands.filter((t) => t.kind === "hexstring");
      for (let i = 0; i + 1 < hex.length; i += 2) {
        const src = hex[i]?.bytes;
        const dst = hex[i + 1]?.bytes;
        if (!src || !dst) continue;
        bytesPerCode = Math.max(bytesPerCode, src.length);
        map.set(hexToNumber(src), utf16be(dst));
      }
      continue;
    }
    if (instruction.operator === "endbfrange") {
      const triples = operands.filter(
        (t) => t.kind === "hexstring" || t.kind === "array"
      );
      for (let i = 0; i + 2 < triples.length; i += 3) {
        const lo = triples[i]?.bytes;
        const hi = triples[i + 1]?.bytes;
        const dst = triples[i + 2];
        if (!lo || !hi || !dst) continue;
        bytesPerCode = Math.max(bytesPerCode, lo.length);
        const start = hexToNumber(lo);
        const end = hexToNumber(hi);
        if (end - start > 0xffff) continue;
        if (dst.kind === "array") {
          (dst.items ?? []).forEach((item, n) => {
            if (item.bytes) map.set(start + n, utf16be(item.bytes));
          });
        } else if (dst.bytes) {
          const base = utf16be(dst.bytes);
          const tail = base.codePointAt(base.length - 1) ?? 0;
          const head = base.slice(0, base.length - 1);
          for (let code = start; code <= end; code++) {
            map.set(code, head + String.fromCodePoint(tail + (code - start)));
          }
        }
      }
    }
  }

  return { map, bytesPerCode: bytesPerCode || 1 };
}

// ---------------------------------------------------------------------------
// Codespaces: how many bytes make one code
// ---------------------------------------------------------------------------

/** One `begincodespacerange` entry: codes of `bytes` length between two bounds. */
export type Codespace = {
  readonly low: number;
  readonly high: number;
  readonly bytes: number;
};

const ONE_BYTE: readonly Codespace[] = [{ low: 0, high: 0xff, bytes: 1 }];
const TWO_BYTE: readonly Codespace[] = [{ low: 0, high: 0xffff, bytes: 2 }];

/** A single-width codespace covering every code of that width. */
const uniform = (width: number): readonly Codespace[] => [
  { low: 0, high: 256 ** width - 1, bytes: width },
];

/**
 * The codespace ranges an embedded CMap declares.
 *
 * This is the one fact a composite font's `/Encoding` stream holds that the
 * rewriter cannot do without. A CMap may map one-byte codes, two-byte codes,
 * or a mixture told apart by their leading byte — and nothing about being
 * `Type0` says which. Identity-H is two bytes; macOS Quartz and PDFTron write
 * single-byte CMaps for every Latin document they produce.
 */
export function parseCodespace(bytes: Uint8Array): Codespace[] {
  const ranges: Codespace[] = [];
  for (const instruction of tokenise(bytes)) {
    if (instruction.operator !== "endcodespacerange") continue;
    const hex = instruction.operands.filter((t) => t.kind === "hexstring");
    for (let i = 0; i + 1 < hex.length; i += 2) {
      const lo = hex[i]?.bytes;
      const hi = hex[i + 1]?.bytes;
      if (!lo || !hi || lo.length === 0 || lo.length > 4) continue;
      ranges.push({ low: hexToNumber(lo), high: hexToNumber(hi), bytes: lo.length });
    }
  }
  return ranges;
}

// ---------------------------------------------------------------------------
// Building an encoding from a font dictionary
// ---------------------------------------------------------------------------

function streamBytes(dict: PDFDict, key: string): Uint8Array | null {
  const raw = dict.lookup(PDFName.of(key));
  if (raw instanceof PDFRawStream) {
    try {
      return decodePDFRawStream(raw).decode();
    } catch {
      return null;
    }
  }
  return null;
}

function simpleTable(dict: PDFDict): { table: string[]; known: boolean } {
  const encoding = dict.lookup(PDFName.of("Encoding"));
  const named = (name: string): string[] | null =>
    name === "WinAnsiEncoding"
      ? [...WIN_ANSI]
      : name === "MacRomanEncoding"
        ? [...MAC_ROMAN]
        : name === "StandardEncoding"
          ? [...STANDARD]
          : null;

  if (encoding instanceof PDFName) {
    const table = named(encoding.asString().replace(/^\//, ""));
    return table ? { table, known: true } : { table: [...STANDARD], known: false };
  }

  if (encoding instanceof PDFDict) {
    const base = encoding.lookup(PDFName.of("BaseEncoding"));
    const table =
      base instanceof PDFName
        ? (named(base.asString().replace(/^\//, "")) ?? [...STANDARD])
        : [...STANDARD];

    const differences = encoding.lookup(PDFName.of("Differences"));
    let known = true;
    if (differences instanceof PDFArray) {
      let code = 0;
      for (let i = 0; i < differences.size(); i++) {
        const entry = differences.get(i);
        if (entry instanceof PDFNumber) {
          code = entry.asNumber();
        } else if (entry instanceof PDFName) {
          const unicode = glyphNameToUnicode(entry.asString().replace(/^\//, ""));
          if (unicode === null) known = false;
          else table[code] = unicode;
          code++;
        }
      }
    }
    return { table, known };
  }

  // No /Encoding: the font's built-in encoding applies, which we cannot read
  // without the font program. WinAnsi is the common truth but not a promise.
  return { table: [...WIN_ANSI], known: false };
}

/**
 * How a composite font's `/Encoding` divides bytes into codes.
 *
 * Read from the font itself, never inferred. This used to be "composite means
 * at least two bytes", which is true of Identity-H and false of every PDF that
 * macOS has ever printed: Quartz embeds a CMap with a `<00> <FF>` codespace
 * and writes one byte per glyph. Decoding those two at a time produced no text
 * at all, the rewriter reported the line as absent from the content stream,
 * and the edit was silently left out of the export.
 *
 * Null when the encoding is a predefined CMap other than Identity — the
 * tables for those are not to hand — so the caller falls back to whatever the
 * ToUnicode CMap declares.
 */
function compositeCodespace(dict: PDFDict): readonly Codespace[] | null {
  const encoding = dict.lookup(PDFName.of("Encoding"));
  if (encoding instanceof PDFName) {
    return /^\/?Identity-[HV]$/.test(encoding.asString()) ? TWO_BYTE : null;
  }
  const embedded = streamBytes(dict, "Encoding");
  if (embedded) {
    const ranges = parseCodespace(embedded);
    if (ranges.length > 0) return ranges;
  }
  return null;
}

function buildEncoding(resourceName: string, dict: PDFDict): FontEncoding {
  const subtype = dict.lookup(PDFName.of("Subtype"));
  const composite =
    subtype instanceof PDFName && subtype.asString().replace(/^\//, "") === "Type0";

  const toUnicodeBytes = streamBytes(dict, "ToUnicode");
  const toUnicode = toUnicodeBytes ? parseToUnicode(toUnicodeBytes) : null;

  if (composite) {
    // The font's own CMap decides the code width. Only when it cannot be read
    // does the ToUnicode CMap's declared width stand in for it — and never a
    // bare assumption of two.
    const codespace =
      compositeCodespace(dict) ?? uniform(Math.max(1, toUnicode?.bytesPerCode ?? 2));
    const vertical = isVerticalFont(dict);
    if (toUnicode && toUnicode.map.size > 0) {
      const widths = glyphAdvance(dict, true, (code) => toUnicode.map.get(code) ?? "");
      return {
        ...fromMap(
          resourceName,
          toUnicode.map,
          codespace,
          true,
          "to-unicode",
          true,
          widths
        ),
        vertical,
      };
    }
    // A composite font without a ToUnicode CMap cannot be decoded from the
    // content stream alone. Say so; the page will degrade rather than be
    // rewritten into nonsense.
    return {
      ...fromMap(resourceName, new Map(), codespace, true, "none", false),
      vertical,
    };
  }

  if (toUnicode && toUnicode.map.size > 0) {
    // A simple font addresses glyphs with single-byte codes whatever
    // codespace its ToUnicode CMap declares — generators routinely write
    // <0000> <FFFF> there for a Type1 font. Trusting the CMap's width would
    // decode every two bytes as one code and yield nothing at all.
    const widths = glyphAdvance(dict, false, (code) => toUnicode.map.get(code) ?? "");
    return fromMap(
      resourceName,
      toUnicode.map,
      ONE_BYTE,
      false,
      "to-unicode",
      true,
      widths
    );
  }

  const { table, known } = simpleTable(dict);
  const map = new Map<number, string>();
  table.forEach((ch, code) => {
    if (ch) map.set(code, ch);
  });
  const widths = glyphAdvance(dict, false, (code) => map.get(code) ?? "");
  return fromMap(resourceName, map, ONE_BYTE, false, "simple-encoding", known, widths);
}

/**
 * An encoding over a codespace.
 *
 * Decoding walks the bytes the way a CMap-aware reader does: at each position
 * the shortest declared width is tried first, and the first width whose code
 * falls inside one of its ranges wins. A single-width codespace — the usual
 * case — reduces to fixed-size steps. Bytes that belong to no range consume
 * the shortest width and produce nothing, which is the spec's own rule and
 * keeps one bad byte from shifting everything after it.
 */
function fromMap(
  resourceName: string,
  map: ReadonlyMap<number, string>,
  codespace: readonly Codespace[],
  composite: boolean,
  source: FontEncoding["source"],
  complete: boolean,
  glyphWidth: ((code: number) => number) | null = null
): FontEncoding {
  const inverse = new Map<string, number>();
  for (const [code, text] of map) if (!inverse.has(text)) inverse.set(text, code);

  const widths = [...new Set(codespace.map((range) => range.bytes))].sort(
    (a, b) => a - b
  );
  const shortest = widths[0] ?? 1;
  const inRange = (code: number, width: number): boolean =>
    codespace.some((r) => r.bytes === width && code >= r.low && code <= r.high);
  const widthOf = (code: number): number =>
    codespace.find((r) => code >= r.low && code <= r.high)?.bytes ?? shortest;

  /*
   * Each code's bytes and text. A byte in no range consumes the shortest
   * width and stands for nothing — the spec's own rule, and what keeps one
   * bad byte from shifting everything after it.
   */
  const codesOf = (bytes: Uint8Array): { start: number; end: number; text: string }[] => {
    const out: { start: number; end: number; text: string }[] = [];
    let i = 0;
    while (i < bytes.length) {
      let taken = 0;
      for (const width of widths) {
        if (i + width > bytes.length) continue;
        let code = 0;
        for (let k = 0; k < width; k++) code = code * 256 + (bytes[i + k] ?? 0);
        if (!inRange(code, width)) continue;
        out.push({ start: i, end: i + width, text: map.get(code) ?? "" });
        taken = width;
        break;
      }
      if (!taken)
        out.push({ start: i, end: Math.min(bytes.length, i + shortest), text: "" });
      i += taken || shortest;
    }
    return out;
  };

  return {
    resourceName,
    bytesPerCode: shortest,
    composite,
    complete: complete && map.size > 0,
    source,
    decode(bytes) {
      return codesOf(bytes)
        .map((code) => code.text)
        .join("");
    },
    codes: codesOf,
    ...(glyphWidth
      ? {
          advance(bytes: Uint8Array) {
            let total = 0;
            for (const code of codesOf(bytes)) {
              let value = 0;
              for (let k = code.start; k < code.end; k++)
                value = value * 256 + (bytes[k] ?? 0);
              total += glyphWidth(value);
            }
            return total;
          },
        }
      : {}),
    encode(text) {
      const out: number[] = [];
      for (const ch of text) {
        const code = inverse.get(ch);
        if (code === undefined) return null;
        const width = widthOf(code);
        for (let k = width - 1; k >= 0; k--) out.push((code >> (8 * k)) & 0xff);
      }
      return Uint8Array.from(out);
    },
  };
}

/**
 * Every font in a resource dictionary, keyed by its resource name.
 *
 * Takes a resources dict rather than a page, because Form XObjects carry their
 * own resources and the text inside one must be decoded with *its* fonts.
 */
export function readFontEncodings(
  resources: PDFDict | undefined,
  context: PDFContext
): Map<string, FontEncoding> {
  const out = new Map<string, FontEncoding>();
  const fonts = resources?.lookup(PDFName.of("Font"));
  if (!(fonts instanceof PDFDict)) return out;

  for (const [key, value] of fonts.entries()) {
    const name = key.asString().replace(/^\//, "");
    const dict =
      value instanceof PDFDict ? value : context.lookup(value as PDFRef, PDFDict);
    if (!dict) continue;
    try {
      out.set(name, buildEncoding(name, dict));
    } catch {
      out.set(name, fromMap(name, new Map(), ONE_BYTE, false, "none", false));
    }
  }
  return out;
}

/**
 * `readFontEncodings` over a page's own resources. Text inside a Form XObject
 * is set in the form's resources, so read those for it instead.
 */
export function readPageFontEncodings(page: PDFPage): Map<string, FontEncoding> {
  return readFontEncodings(page.node.Resources(), page.doc.context);
}

/** For diagnostics: how a hex or literal operand reads as raw codes. */
export function describeOperand(bytes: Uint8Array): string {
  return latin1(bytes)
    .split("")
    .map((c) => c.charCodeAt(0).toString(16).padStart(2, "0"))
    .join(" ");
}

/**
 * Text as WinAnsiEncoding codes — how a standard-fourteen face that pdf-lib
 * embeds numbers its glyphs. Null when a character has no code there.
 *
 * A restyle that switches a run into Helvetica Bold writes the run's text in
 * these codes: the run's own codes belong to its own font and mean something
 * else to this one.
 */
export function encodeWinAnsi(text: string): Uint8Array | null {
  const out: number[] = [];
  for (const ch of text) {
    const code = WIN_ANSI_CODES.get(ch);
    if (code === undefined) return null;
    out.push(code);
  }
  return Uint8Array.from(out);
}

const WIN_ANSI_CODES = (() => {
  const codes = new Map<string, number>();
  WIN_ANSI.forEach((ch, code) => {
    if (ch && !codes.has(ch)) codes.set(ch, code);
  });
  return codes;
})();

export { PDFHexString };
