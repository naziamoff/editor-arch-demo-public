import { type Matrix, type Rect } from "./model";
import {
  type Instruction,
  nameKey,
  type Token,
  TEXT_SHOWING,
  tokenise,
} from "../pdf-syntax";
import { type Match, type RewriteStream, type TextSlot } from "./types";

/**
 * Reading a page's streams into text slots, and finding text in them.
 *
 * Everything the rewriter needs to know about where a run's text sits in the
 * content stream, and under which state: the font, the matrices, the fill.
 */

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export const numbersOf = (instruction: Instruction): number[] =>
  instruction.operands.filter((t) => t.kind === "number").map((t) => t.number ?? 0);

export function multiply(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[1] * b[2],
    a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2],
    a[2] * b[1] + a[3] * b[3],
    a[4] * b[0] + a[5] * b[2] + b[4],
    a[4] * b[1] + a[5] * b[3] + b[5],
  ];
}

/** A place that could be anywhere on the page. */
const EVERYWHERE: Rect = { x: -1e9, y: -1e9, width: 2e9, height: 2e9 };

/** The unit square under `ctm` — where a `Do` image actually lands. */
export function imageRect(ctm: Matrix): Rect {
  const xs = [ctm[4], ctm[0] + ctm[4], ctm[2] + ctm[4], ctm[0] + ctm[2] + ctm[4]];
  const ys = [ctm[5], ctm[1] + ctm[5], ctm[3] + ctm[5], ctm[1] + ctm[3] + ctm[5]];
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export type ImagePlacement = {
  readonly streamId: string;
  readonly name: string;
  readonly rect: Rect;
  readonly instruction: Instruction;
};

export type Scan = {
  readonly slots: readonly TextSlot[];
  readonly pageText: string;
  readonly images: readonly ImagePlacement[];
  readonly instructions: ReadonlyMap<string, readonly Instruction[]>;
};

/**
 * Walks every stream once, tracking just enough graphics state: the CTM stack
 * for image placement, and the current font and size for text.
 */
export function scan(streams: readonly RewriteStream[]): Scan {
  const slots: TextSlot[] = [];
  const images: ImagePlacement[] = [];
  const instructionsById = new Map<string, readonly Instruction[]>();
  let pageText = "";
  const same = (a: Matrix, b: Matrix) =>
    a.every((value, k) => Math.abs(value - (b[k] ?? 0)) < 1e-6);
  const unknown: Matrix = [NaN, NaN, NaN, NaN, NaN, NaN];
  const numbersIn = (instruction: Instruction): Matrix | null => {
    const n = numbersOf(instruction);
    return n.length >= 6
      ? [n[0] ?? 1, n[1] ?? 0, n[2] ?? 0, n[3] ?? 1, n[4] ?? 0, n[5] ?? 0]
      : null;
  };

  /*
   * Where each form is drawn, found before anything is placed.
   *
   * A form's text is in its own space, and measured there it was nowhere near
   * the line it shows on — so a redaction on that line missed it. So every
   * `Do` is noted first, in the space of the stream that draws it, and each
   * form's places are worked out through its parents, whatever order the
   * streams come in: a form drawn by a form listed after it used to be
   * counted as drawn nowhere.
   */
  const draws: { parent: string; child: string; ctm: Matrix }[] = [];
  const streamOf = new Map(streams.map((stream) => [stream.id, stream]));
  /** Where a stream's names live: its own id, or its parent's if it has no resources. */
  const scopeOf = (id: string): string =>
    streamOf.get(id)?.inherits && id.includes("/")
      ? scopeOf(id.slice(0, id.lastIndexOf("/")))
      : id;
  for (const stream of streams) {
    const instructions = tokenise(stream.content);
    instructionsById.set(stream.id, instructions);
    let local: Matrix = IDENTITY;
    const saved: Matrix[] = [];
    for (const instruction of instructions) {
      if (instruction.operator === "q") saved.push(local);
      else if (instruction.operator === "Q") local = saved.pop() ?? IDENTITY;
      else if (instruction.operator === "cm") {
        const m = numbersIn(instruction);
        if (m) local = multiply(m, local);
      } else if (instruction.operator === "Do") {
        const name = instruction.operands.find((t) => t.kind === "name")?.name;
        if (name)
          draws.push({
            parent: stream.id,
            child: `${scopeOf(stream.id)}/${nameKey(name)}`,
            ctm: local,
          });
      }
    }
  }
  const byId = new Map<string, RewriteStream>();
  for (const stream of streams) {
    byId.set(stream.id, stream);
    for (const alias of stream.aliases ?? []) byId.set(alias, stream);
  }
  type Placing = { readonly places: readonly Matrix[]; readonly lost: boolean };
  const placesOf = new Map<string, Placing>();
  /*
   * Every place a stream is drawn on this page. A draw from a stream drawn
   * nowhere here adds none — a footer form that only another page draws
   * does not make the logo it draws unplaceable on this one. Lost is for
   * what cannot be followed: a matrix it cannot read, a chain too deep, a
   * cycle. A lost stream's text counts as anywhere.
   */
  const placing = (stream: RewriteStream, depth: number): Placing => {
    if (stream.ctm !== undefined) return { places: [stream.ctm], lost: false };
    if (stream.id === "page") return { places: [IDENTITY], lost: false };
    const known = placesOf.get(stream.id);
    if (known) return known;
    placesOf.set(stream.id, { places: [], lost: true }); // a cycle is lost
    const matrix = stream.matrix ?? IDENTITY;
    if (depth > 8 || !matrix.every(Number.isFinite)) return { places: [], lost: true };
    const found: Matrix[] = [];
    let lost = false;
    for (const draw of draws) {
      if (byId.get(draw.child) !== stream) continue;
      const parent = byId.get(draw.parent);
      const above = parent ? placing(parent, depth + 1) : { places: [], lost: false };
      if (above.lost) lost = true;
      for (const base of above.places)
        found.push(multiply(matrix, multiply(draw.ctm, base)));
    }
    const distinct = found.filter(
      (m, at) => found.findIndex((other) => same(other, m)) === at
    );
    const result: Placing =
      lost || !distinct.every((m) => m.every(Number.isFinite))
        ? { places: [], lost: true }
        : { places: distinct, lost: false };
    placesOf.set(stream.id, result);
    return result;
  };
  for (const stream of streams) {
    const instructions = instructionsById.get(stream.id) ?? [];

    /*
     * One place: the CTM starts there. Several: the text is measured in the
     * form's own space and placed at each (`TextSlot.bases`), so a form drawn
     * as a header and again as a footer is on two lines, not on none. None
     * it can follow, and the text is not placed.
     */
    const { places, lost } = placing(stream, 0);
    /*
     * A form this page never draws shows nothing on it: its text is no one's
     * to edit or redact here. Pages that share one resource dictionary list
     * every page's forms on each, and taken as "anywhere", every one of them
     * was rewritten for one redaction — a 240-page file came out ten times
     * its size.
     */
    if (places.length === 0 && !lost) continue;
    const bases = [...places];
    const placed = bases.length > 0;
    const base: Matrix = bases.length === 1 && bases[0] ? bases[0] : IDENTITY;
    const several = bases.length > 1 ? bases : undefined;

    let ctm: Matrix = base;
    const ctmStack: Matrix[] = [];
    let fontName = "";
    let fontSize = 0;
    /*
     * The text state is graphics state: `q` saves it and `Q` puts it back,
     * font, spacing, scaling, leading and rise alike.
     */
    const fontStack: {
      name: string;
      size: number;
      charSpacing: number;
      wordSpacing: number;
      rise: number;
      horizontalScale: number;
      leading: number;
    }[] = [];
    // Text object state. Not saved by q/Q — it lives between BT and ET.
    let tlm: Matrix = IDENTITY;
    let leading = 0;
    /*
     * Character spacing and rise persist across text objects; the fill colour
     * is graphics state and so is saved by q/Q, like the font. Default fill is
     * black, which is what a stream that never sets one gets.
     */
    let charSpacing = 0;
    let wordSpacing = 0;
    let rise = 0;
    let horizontalScale = 1;
    let fill = "0 g";
    /*
     * The colour space `sc` and `scn` values are in: named by `cs`, or set by
     * `g`, `rg` and `k`. Their operands mean nothing without it, and a restore
     * written after a restyle's `rg` would hand four CMYK numbers to
     * DeviceRGB — invalid, and the rest of the text object miscoloured.
     */
    let fillSpace = "/DeviceGray";
    const fillStack: { fill: string; space: string }[] = [];
    /** A name operand as the stream spelled it, escapes and all. */
    const raw = (token: Token): string =>
      String.fromCharCode(...stream.content.subarray(token.start, token.end));
    const numbers = numbersOf;
    const nextLine = (tx: number, ty: number) => {
      tlm = multiply([1, 0, 0, 1, tx, ty], tlm);
    };

    instructions.forEach((instruction, instructionIndex) => {
      switch (instruction.operator) {
        case "q":
          ctmStack.push(ctm);
          fontStack.push({
            name: fontName,
            size: fontSize,
            charSpacing,
            wordSpacing,
            rise,
            horizontalScale,
            leading,
          });
          fillStack.push({ fill, space: fillSpace });
          return;
        case "Q": {
          ctm = ctmStack.pop() ?? base;
          const font = fontStack.pop();
          fontName = font?.name ?? "";
          fontSize = font?.size ?? 0;
          if (font) {
            charSpacing = font.charSpacing;
            wordSpacing = font.wordSpacing;
            rise = font.rise;
            horizontalScale = font.horizontalScale;
            leading = font.leading;
          }
          const saved = fillStack.pop();
          fill = saved?.fill ?? "0 g";
          fillSpace = saved?.space ?? "/DeviceGray";
          return;
        }
        case "cs": {
          // A new space starts at its own initial colour: naming it again
          // is the whole of putting it back.
          const name = instruction.operands.find((t) => t.kind === "name");
          if (name) {
            fillSpace = raw(name);
            fill = `${fillSpace} cs`;
          }
          return;
        }
        case "g":
        case "rg":
        case "k":
        case "sc":
        case "scn": {
          // Kept verbatim: re-spelling a CMYK fill as RGB would shift the
          // colour of text nobody asked to restyle. A pattern's name too.
          const operands = instruction.operands
            .filter((t) => t.kind === "number" || t.kind === "name")
            .map((t) => (t.kind === "name" ? raw(t) : fmt(t.number ?? 0)));
          if (operands.length === 0) return;
          const shown = `${operands.join(" ")} ${instruction.operator}`;
          if (instruction.operator === "g") fillSpace = "/DeviceGray";
          if (instruction.operator === "rg") fillSpace = "/DeviceRGB";
          if (instruction.operator === "k") fillSpace = "/DeviceCMYK";
          const inSpace = instruction.operator === "sc" || instruction.operator === "scn";
          fill = inSpace ? `${fillSpace} cs ${shown}` : shown;
          return;
        }
        case "Tc":
          charSpacing = numbersOf(instruction)[0] ?? 0;
          return;
        case "Tw":
          wordSpacing = numbersOf(instruction)[0] ?? 0;
          return;
        case "Ts":
          rise = numbersOf(instruction)[0] ?? 0;
          return;
        case "Tz":
          horizontalScale = (numbersOf(instruction)[0] ?? 100) / 100;
          return;
        case "cm": {
          const n = instruction.operands
            .filter((t) => t.kind === "number")
            .map((t) => t.number ?? 0);
          if (n.length >= 6) {
            ctm = multiply(
              [n[0] ?? 1, n[1] ?? 0, n[2] ?? 0, n[3] ?? 1, n[4] ?? 0, n[5] ?? 0],
              ctm
            );
          }
          return;
        }
        case "Tf": {
          const name = instruction.operands.find((t) => t.kind === "name");
          const size = instruction.operands.find((t) => t.kind === "number");
          // Keyed as the font dictionary keys it, and fit to write back.
          if (name?.name) fontName = nameKey(name.name);
          if (size?.number !== undefined) fontSize = size.number;
          return;
        }
        case "Do": {
          const token = instruction.operands.find((t) => t.kind === "name")?.name;
          const name = token === undefined ? undefined : nameKey(token);
          if (name) {
            // Where this draw lands: once, at each of the stream's places, or
            // somewhere it cannot say — which, for an image under a
            // redaction, has to mean anywhere.
            const at = !placed
              ? [unknown]
              : several
                ? several.map((b) => multiply(ctm, b))
                : [ctm];
            for (const m of at) {
              images.push({
                streamId: stream.id,
                name,
                rect: placed ? imageRect(m) : EVERYWHERE,
                instruction,
              });
            }
          }
          return;
        }
        case "BT":
          tlm = IDENTITY;
          return;
        case "Tm": {
          const n = numbers(instruction);
          if (n.length >= 6)
            tlm = [n[0] ?? 1, n[1] ?? 0, n[2] ?? 0, n[3] ?? 1, n[4] ?? 0, n[5] ?? 0];
          return;
        }
        case "Td": {
          const [tx = 0, ty = 0] = numbers(instruction);
          nextLine(tx, ty);
          return;
        }
        case "TD": {
          const [tx = 0, ty = 0] = numbers(instruction);
          leading = -ty;
          nextLine(tx, ty);
          return;
        }
        case "TL":
          leading = numbers(instruction)[0] ?? 0;
          return;
        case "T*":
          nextLine(0, -leading);
          return;
        case '"': {
          // Word and character spacing first, as `Tw` and `Tc` would.
          const [aw, ac] = numbers(instruction);
          if (aw !== undefined) wordSpacing = aw;
          if (ac !== undefined) charSpacing = ac;
          nextLine(0, -leading);
          break;
        }
        case "'":
          // Moves to the next line before showing; the text is a slot.
          nextLine(0, -leading);
          break;
        default:
          break;
      }

      if (!TEXT_SHOWING.has(instruction.operator)) return;

      const encoding = stream.fonts.get(fontName);
      const stringTokens: Token[] = [];
      const collect = (token: Token) => {
        if (token.kind === "string" || token.kind === "hexstring") {
          stringTokens.push(token);
        } else if (token.items) {
          token.items.forEach(collect);
        }
      };
      instruction.operands.forEach(collect);

      for (const token of stringTokens) {
        const text = encoding && token.bytes ? encoding.decode(token.bytes) : "";
        slots.push({
          streamId: stream.id,
          token,
          instructionIndex,
          fontName,
          fontSize,
          charSpacing,
          rise,
          fill,
          text,
          textStart: pageText.length,
          textEnd: pageText.length + text.length,
          tlm,
          ctm,
          horizontalScale,
          wordSpacing,
          placed,
          ...(several ? { bases: several } : {}),
        });
        pageText += text;
      }
    });
  }

  return { slots, pageText, images, instructions: instructionsById };
}

export const escapeRegExp = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Every place `needle` occurs in the page's text, tolerating whitespace.
 *
 * A reader reports what a human sees; a content stream holds what the file
 * says, and those differ. pdf.js synthesises a space wherever two show-text
 * operators are positioned apart, so a run it calls "TAX INVOICE" can be
 * `(TAX) Tj (INVOICE) Tj` with no space character anywhere in the file.
 * Matching literally would fail to find it — and for a redaction, "could not
 * find it" used to mean the secret shipped. So whitespace in the target
 * matches any amount of whitespace, including none.
 */
export function findAll(pageText: string, needle: string): Match[] {
  if (needle.length === 0) return [];
  const pattern = needle.trim().split(/\s+/).map(escapeRegExp).join("\\s*");
  if (pattern.length === 0) return [];

  const matches: Match[] = [];
  const re = new RegExp(pattern, "g");
  for (;;) {
    const m = re.exec(pageText);
    if (!m) break;
    matches.push({ start: m.index, end: m.index + m[0].length });
    // Non-overlapping: two overlapping matches would splice the same operand
    // twice, which applySplices rightly refuses.
    re.lastIndex = m.index + Math.max(1, m[0].length);
  }
  return matches;
}

/**
 * Locates `before`. The run id gives an expected position; when the same
 * string appears several times the occurrence nearest that position wins.
 *
 * Matching on content rather than on operator index is deliberate: pdf.js
 * merges and splits show-text operators when it builds text items, so an
 * ordinal agreed by the reader and the writer would be a fiction.
 */
export function locate(scanned: Scan, before: string, hintOrdinal: number): Match | null {
  const matches = findAll(scanned.pageText, before);
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0] ?? null;

  const hintSlot = scanned.slots[Math.min(hintOrdinal, scanned.slots.length - 1)];
  const target = hintSlot?.textStart ?? 0;
  return matches.reduce((best, m) =>
    Math.abs(m.start - target) < Math.abs(best.start - target) ? m : best
  );
}

/** A number as PDF wants it: no exponent, no trailing zeros, never "-0". */
export const fmt = (n: number): string => {
  const text = n.toFixed(4).replace(/\.?0+$/, "");
  return text === "-0" || text === "" ? "0" : text;
};
