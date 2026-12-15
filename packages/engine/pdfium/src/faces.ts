/**
 * Which face text is set in. The standard 14 faces need nothing embedded but show only WinAnsi; anything else goes to a
 * catalogue face: Arimo, Tinos or Cousine, drawn to the widths of Helvetica, Times and Courier. They cover Latin,
 * Cyrillic and Greek; other scripts are refused with `no-glyph`.
 */

/** WinAnsi beyond Latin-1: the characters it puts at 0x80–0x9F. */
const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

export function winAnsiCovers(text: string): boolean {
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;

    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.has(char)) continue;

    return false;
  }

  return true;
}

const SCRIPT_PATTERN_LIST: readonly [string, RegExp][] = [
  ["latin", /\p{Script=Latin}/u],
  ["cyrillic", /\p{Script=Cyrillic}/u],
  ["greek", /\p{Script=Greek}/u],
  ["arabic", /\p{Script=Arabic}/u],
  ["hebrew", /\p{Script=Hebrew}/u],
  ["devanagari", /\p{Script=Devanagari}/u],
  ["thai", /\p{Script=Thai}/u],
  ["han", /\p{Script=Han}/u],
  ["hiragana", /\p{Script=Hiragana}/u],
  ["katakana", /\p{Script=Katakana}/u],
  ["hangul", /\p{Script=Hangul}/u],
];

/** Writing systems in the text, for a failure the host may see: never the text itself. */
export function scriptsIn(text: string): string[] {
  const found = new Set<string>();

  for (const char of text) {
    if (/[\p{Script=Common}\p{Script=Inherited}]/u.test(char)) continue;

    found.add(SCRIPT_PATTERN_LIST.find(([, pattern]) => pattern.test(char))?.[0] ?? "other");
  }

  return [...found];
}

export type Family = "helvetica" | "times" | "courier";

export interface Traits {
  family: Family;
  bold: boolean;
  italic: boolean;
}

/** What a font looks like, from its PDF name, e.g. "ABCDEF+TimesNewRoman-BoldItalic". */
export function traitsOf(baseFontName: string, weight = 400): Traits {
  const name = baseFontName.replace(/^[A-Z]{6}\+/, "");
  const family: Family = /courier|mono|consol|cousine/i.test(name)
    ? "courier"
    : /times|serif|roman|georgia|garamond|tinos|minion/i.test(name)
      ? "times"
      : "helvetica";

  return {
    family,
    bold: weight >= 600 || /bold|black|heavy|semibold|demi/i.test(name),
    italic: /italic|oblique|slant/i.test(name),
  };
}

const STANDARD_FACE: Record<Family, [regular: string, bold: string, italic: string, boldItalic: string]> = {
  helvetica: ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique", "Helvetica-BoldOblique"],
  times: ["Times-Roman", "Times-Bold", "Times-Italic", "Times-BoldItalic"],
  courier: ["Courier", "Courier-Bold", "Courier-Oblique", "Courier-BoldOblique"],
};

const CATALOGUE_FAMILY: Record<Family, string> = { helvetica: "arimo", times: "tinos", courier: "cousine" };

function styleIndex({ bold, italic }: Traits): 0 | 1 | 2 | 3 {
  return bold ? (italic ? 3 : 1) : italic ? 2 : 0;
}

/** A face text can be set in: a standard one by name, or a catalogue file the sdk loads. */
export type Face = { kind: "standard"; name: string } | { kind: "catalogue"; file: string };

/** The face nearest `traits` that can show `text`: standard when WinAnsi holds it, the catalogue otherwise. */
export function faceFor(text: string, traits: Traits): Face {
  if (winAnsiCovers(text)) return { kind: "standard", name: STANDARD_FACE[traits.family][styleIndex(traits)] };

  const style = ["regular", "bold", "italic", "bold-italic"][styleIndex(traits)];

  return { kind: "catalogue", file: `${CATALOGUE_FAMILY[traits.family]}-${style}.ttf` };
}

export const PLAIN: Traits = { family: "helvetica", bold: false, italic: false };
