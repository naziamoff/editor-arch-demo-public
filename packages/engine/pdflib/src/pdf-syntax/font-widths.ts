import {
  PDFArray,
  PDFDict,
  PDFName,
  PDFNumber,
  PDFRawStream,
  StandardFontEmbedder,
  StandardFonts,
  decodePDFRawStream,
} from "pdf-lib";
import { latin1 } from "./content-stream";

/**
 * How far each glyph of a font advances, in thousandths of text space.
 *
 * What lets characters be taken out of a line without moving the rest of it:
 * a redacted word leaves a gap exactly its own width, where it used to leave
 * none — the words after it slid left under the black mark, which then hid
 * the start of the next word and showed the space where the redacted one had
 * been.
 *
 * From the font dictionary when it says (`/Widths` for a simple font, `/W`
 * and `/DW` for a composite one with an Identity encoding), and from the
 * standard fourteen fonts' own metrics for the fonts that are not obliged to.
 * Null when neither applies, and the caller keeps its old behaviour.
 */

const N = PDFName.of;

const number = (value: unknown): number | null =>
  value instanceof PDFNumber ? value.asNumber() : null;

/** The standard fourteen, and the names producers commonly give them. */
const STANDARD: Record<string, StandardFonts> = {
  "Times-Roman": StandardFonts.TimesRoman,
  "Times-Bold": StandardFonts.TimesRomanBold,
  "Times-Italic": StandardFonts.TimesRomanItalic,
  "Times-BoldItalic": StandardFonts.TimesRomanBoldItalic,
  Helvetica: StandardFonts.Helvetica,
  "Helvetica-Bold": StandardFonts.HelveticaBold,
  "Helvetica-Oblique": StandardFonts.HelveticaOblique,
  "Helvetica-BoldOblique": StandardFonts.HelveticaBoldOblique,
  Courier: StandardFonts.Courier,
  "Courier-Bold": StandardFonts.CourierBold,
  "Courier-Oblique": StandardFonts.CourierOblique,
  "Courier-BoldOblique": StandardFonts.CourierBoldOblique,
  Symbol: StandardFonts.Symbol,
  ZapfDingbats: StandardFonts.ZapfDingbats,
  Arial: StandardFonts.Helvetica,
  ArialMT: StandardFonts.Helvetica,
  "Arial,Bold": StandardFonts.HelveticaBold,
  "Arial-BoldMT": StandardFonts.HelveticaBold,
  TimesNewRoman: StandardFonts.TimesRoman,
  TimesNewRomanPSMT: StandardFonts.TimesRoman,
  "TimesNewRoman,Bold": StandardFonts.TimesRomanBold,
  "TimesNewRomanPS-BoldMT": StandardFonts.TimesRomanBold,
  CourierNew: StandardFonts.Courier,
  CourierNewPSMT: StandardFonts.Courier,
};

/**
 * Whether a composite font writes top to bottom: an `-V` CMap, or an embedded
 * one that says `/WMode 1`. Its glyphs advance down the page, so neither a gap
 * along the line nor the line's one baseline means anything for it.
 */
export function isVerticalFont(dict: PDFDict): boolean {
  const encoding = dict.lookup(N("Encoding"));
  if (encoding instanceof PDFName) return /-V$/.test(encoding.asString());
  if (encoding instanceof PDFRawStream) {
    const mode = number(encoding.dict.lookup(N("WMode")));
    if (mode !== null) return mode === 1;
    try {
      const text = latin1(decodePDFRawStream(encoding).decode());
      return /\/WMode\s+1\b/.test(text);
    } catch {
      return false;
    }
  }
  return false;
}

/** Widths by code for a simple font, or null. `textOf` decodes one code. */
function simpleWidths(
  dict: PDFDict,
  textOf: (code: number) => string
): ((code: number) => number) | null {
  const widths = dict.lookup(N("Widths"));
  const first = number(dict.lookup(N("FirstChar")));
  if (widths instanceof PDFArray && first !== null) {
    const descriptor = dict.lookup(N("FontDescriptor"));
    const missing =
      (descriptor instanceof PDFDict
        ? number(descriptor.lookup(N("MissingWidth")))
        : null) ?? 0;
    /*
     * A Type3 font's widths are in its own glyph space, which its
     * /FontMatrix maps to text space — 1/2048 of an em for a font Skia made,
     * not the usual 1/1000 — so a gap cut from one came out twice too wide.
     */
    const matrix = dict.lookup(N("FontMatrix"));
    const scale =
      dict.lookup(N("Subtype")) === N("Type3") && matrix instanceof PDFArray
        ? (number(matrix.lookup(0)) ?? 0.001) * 1000
        : 1;
    const table = widths
      .asArray()
      .map((_, at) => (number(widths.lookup(at)) ?? missing) * scale);
    return (code) => table[code - first] ?? missing * scale;
  }
  const base = dict.lookup(N("BaseFont"));
  const name =
    base instanceof PDFName ? base.decodeText().replace(/^[A-Z]{6}\+/, "") : "";
  const standard = STANDARD[name];
  if (!standard) return null;
  // The enum and the embedder's own name type are the same strings.
  const embedder = StandardFontEmbedder.for(
    standard as unknown as Parameters<typeof StandardFontEmbedder.for>[0]
  );
  const cache = new Map<number, number>();
  return (code) => {
    const known = cache.get(code);
    if (known !== undefined) return known;
    let width = 0;
    try {
      const text = textOf(code);
      width = text ? embedder.widthOfTextAtSize(text, 1000) : 0;
    } catch {
      // A code the standard encoding has no glyph for: no advance to keep.
      width = 0;
    }
    cache.set(code, width);
    return width;
  };
}

/** Widths by code for a composite font whose codes are its CIDs, or null. */
function compositeWidths(dict: PDFDict): ((code: number) => number) | null {
  const encoding = dict.lookup(N("Encoding"));
  const identity =
    encoding instanceof PDFName && /^\/?Identity-[HV]$/.test(encoding.asString());
  if (!identity) return null;
  const descendant = dict.lookupMaybe(N("DescendantFonts"), PDFArray)?.lookup(0);
  if (!(descendant instanceof PDFDict)) return null;
  const fallback = number(descendant.lookup(N("DW"))) ?? 1000;
  const table = new Map<number, number>();
  const w = descendant.lookupMaybe(N("W"), PDFArray);
  for (let at = 0; w && at < w.size();) {
    const start = number(w.lookup(at));
    const next = w.lookup(at + 1);
    if (start === null) break;
    if (next instanceof PDFArray) {
      next.asArray().forEach((_, k) => {
        const value = number(next.lookup(k));
        if (value !== null) table.set(start + k, value);
      });
      at += 2;
    } else {
      const end = number(next);
      const value = number(w.lookup(at + 2));
      if (end === null || value === null) break;
      // A range is cheap to state and could be enormous to expand.
      for (let cid = start; cid <= end && cid - start < 65536; cid++)
        table.set(cid, value);
      at += 3;
    }
  }
  return (code) => table.get(code) ?? fallback;
}

/**
 * Each code's advance, in thousandths of text space, or null when the font
 * cannot say. `textOf` decodes one code, for the standard fonts' metrics.
 */
export function glyphAdvance(
  dict: PDFDict,
  composite: boolean,
  textOf: (code: number) => string
): ((code: number) => number) | null {
  try {
    if (composite && isVerticalFont(dict)) return null;
    return composite ? compositeWidths(dict) : simpleWidths(dict, textOf);
  } catch {
    return null;
  }
}
