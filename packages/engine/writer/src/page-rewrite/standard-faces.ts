import { StandardFonts } from "pdf-lib";

/**
 * Which of the standard 14 fonts stands in for a document face. Ported from vector-pdf
 * `pdf-write/src/export.ts` (`STANDARD_FAMILIES`, `standardVariants`, `fallbackFace`).
 */

const STANDARD_FAMILIES: Record<string, readonly [string, string, string, string]> = {
  helvetica: [
    StandardFonts.Helvetica,
    StandardFonts.HelveticaBold,
    StandardFonts.HelveticaOblique,
    StandardFonts.HelveticaBoldOblique,
  ],
  arial: [
    StandardFonts.Helvetica,
    StandardFonts.HelveticaBold,
    StandardFonts.HelveticaOblique,
    StandardFonts.HelveticaBoldOblique,
  ],
  times: [
    StandardFonts.TimesRoman,
    StandardFonts.TimesRomanBold,
    StandardFonts.TimesRomanItalic,
    StandardFonts.TimesRomanBoldItalic,
  ],
  "times new roman": [
    StandardFonts.TimesRoman,
    StandardFonts.TimesRomanBold,
    StandardFonts.TimesRomanItalic,
    StandardFonts.TimesRomanBoldItalic,
  ],
  courier: [
    StandardFonts.Courier,
    StandardFonts.CourierBold,
    StandardFonts.CourierOblique,
    StandardFonts.CourierBoldOblique,
  ],
};

/** Keyword buckets: face names in the wild are not tidy (`ABCDEF+Arial-BoldMT`, `TimesNewRomanPSMT`). */
const FAMILY_BUCKETS: readonly (readonly [RegExp, keyof typeof STANDARD_FAMILIES])[] = [
  [/courier|mono|consol|menlo|monaco/i, "courier"],
  [/times|georgia|garamond|book|roman|serif|minion|cambria|palatino/i, "times"],
  [/./, "helvetica"],
];

export function standardVariants(family: string): readonly [string, string, string, string] | undefined {
  const name = family
    .trim()
    .replace(/^[A-Z]{6}\+/, "")
    .replace(/[-_ ]?\b(MT|PS|LT|Std|Pro|Neue|New)\b/gi, "");
  const exact = STANDARD_FAMILIES[name.toLowerCase()];

  if (exact) return exact;

  const bucket = FAMILY_BUCKETS.find(([match]) => match.test(name))?.[1];

  return bucket ? STANDARD_FAMILIES[bucket] : undefined;
}

/** The standard face a missing glyph is drawn in: the family and cut nearest the run's own font. */
export function fallbackFace(baseFont: string): string {
  const name = baseFont.replace(/^[A-Z]{6}\+/, "");
  const variants = standardVariants(name) ?? STANDARD_FAMILIES["helvetica"];
  const bold = /bold|black|heavy|semibold|demi/i.test(name);
  const italic = /italic|oblique|slant/i.test(name);

  return variants?.[(bold ? 1 : 0) + (italic ? 2 : 0)] ?? StandardFonts.Helvetica;
}
