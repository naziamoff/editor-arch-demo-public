/**
 * The bidirectional algorithm, UAX #9, reduced to what a PDF needs.
 *
 * This is the second half of working outside Western Europe, and the half that
 * is invisible until it is wrong. A PDF draws glyphs in *visual* order: the
 * first glyph in the string lands leftmost. Text is *stored* in logical order:
 * the first letter of an Arabic word is its rightmost glyph. Hand the file
 * logical order and Arabic comes out mirrored — still legible to a machine
 * extracting text, and unreadable to a person.
 *
 * Shaping — joining Arabic letters into their initial/medial/final forms,
 * reordering Indic vowel signs, stacking Thai marks — is *not* done here.
 * fontkit does it inside pdf-lib's font embedder, driven by the font's own
 * OpenType tables, which is the only correct place for it. What fontkit does
 * not do is reordering across a mixed-direction line, because that is a
 * property of the paragraph and not of any one font. So this file does exactly
 * that and nothing else.
 *
 * Scope: the implicit algorithm — rules P2–P3, W1–W7, N1–N2, I1–I2, L1–L2.
 * N0 (paired brackets) is not implemented: a bracket takes its direction
 * from its neighbours like any other neutral.
 * The explicit embedding and isolate controls (U+202A–U+202E, U+2066–U+2069)
 * are treated as removable formatting rather than implemented, because they
 * almost never survive a copy-paste into an editor and implementing them
 * properly doubles the size of this file for a case we have never seen.
 */

/** Bidi character classes, named as UAX #9 names them. */
export type BidiClass =
  | "L"
  | "R"
  | "AL"
  | "EN"
  | "ES"
  | "ET"
  | "AN"
  | "CS"
  | "NSM"
  | "BN"
  | "B"
  | "S"
  | "WS"
  | "ON";

/** Reading direction: an even embedding level is `ltr`, an odd one `rtl`. */
export type Direction = "ltr" | "rtl";

const inRange = (cp: number, lo: number, hi: number) => cp >= lo && cp <= hi;

/**
 * The class of one code point.
 *
 * A table rather than the real Unicode database, for the same reason
 * `script.ts` uses ranges: the full BidiClass property is ~4,000 entries, and
 * the distinctions that change the answer for real text are far fewer.
 */
export function bidiClassOf(cp: number): BidiClass {
  // Strong right-to-left.
  if (inRange(cp, 0x0590, 0x05ff) || inRange(cp, 0xfb1d, 0xfb4f)) return "R";
  if (inRange(cp, 0x07c0, 0x089f)) return "R"; // NKo, Samaritan
  if (inRange(cp, 0x0600, 0x0605) || inRange(cp, 0x06dd, 0x06dd)) return "AN";
  if (inRange(cp, 0x0660, 0x0669) || inRange(cp, 0x066b, 0x066c)) return "AN";
  if (inRange(cp, 0x06f0, 0x06f9)) return "EN"; // extended Arabic-Indic digits
  if (inRange(cp, 0x0610, 0x061a) || inRange(cp, 0x064b, 0x065f)) return "NSM";
  if (inRange(cp, 0x0670, 0x0670) || inRange(cp, 0x06d6, 0x06dc)) return "NSM";
  if (inRange(cp, 0x06df, 0x06e8) || inRange(cp, 0x06ea, 0x06ed)) return "NSM";
  if (inRange(cp, 0x0600, 0x07bf) || inRange(cp, 0xfb50, 0xfdff)) return "AL";
  if (inRange(cp, 0xfe70, 0xfeff)) return "AL";

  // Combining marks that are not Arabic.
  if (inRange(cp, 0x0300, 0x036f)) return "NSM";
  if (inRange(cp, 0x0483, 0x0489)) return "NSM";
  if (inRange(cp, 0x0591, 0x05bd) || inRange(cp, 0x05bf, 0x05c7)) return "NSM";
  if (inRange(cp, 0x0900, 0x0903) || inRange(cp, 0x093a, 0x094f)) return "NSM";
  if (inRange(cp, 0x0e31, 0x0e31) || inRange(cp, 0x0e34, 0x0e3a)) return "NSM";
  if (inRange(cp, 0x0e47, 0x0e4e)) return "NSM";
  if (inRange(cp, 0x20d0, 0x20ff) || inRange(cp, 0xfe00, 0xfe0f)) return "NSM";

  // Numbers and their satellites.
  if (inRange(cp, 0x0030, 0x0039)) return "EN";
  if (cp === 0x002b || cp === 0x002d || cp === 0x207a || cp === 0x207b) return "ES";
  if (cp === 0x0023 || cp === 0x0024 || cp === 0x0025) return "ET";
  if (cp === 0x00a0) return "CS";
  if (inRange(cp, 0x00a2, 0x00a5) || cp === 0x00b0 || cp === 0x00b1) return "ET";
  if (inRange(cp, 0x2030, 0x2034) || inRange(cp, 0x20a0, 0x20cf)) return "ET";
  if (cp === 0x002c || cp === 0x002e || cp === 0x002f || cp === 0x003a) return "CS";

  // Separators and space.
  if (cp === 0x000a || cp === 0x000d || cp === 0x001c || cp === 0x0085) return "B";
  if (inRange(cp, 0x2029, 0x2029)) return "B";
  if (cp === 0x0009 || cp === 0x000b || cp === 0x001f) return "S";
  if (cp === 0x0020 || cp === 0x000c || cp === 0x2028) return "WS";
  if (inRange(cp, 0x2000, 0x200a) || cp === 0x3000) return "WS";

  // Formatting characters we remove rather than honour.
  if (inRange(cp, 0x202a, 0x202e) || inRange(cp, 0x2066, 0x2069)) return "BN";
  if (cp === 0x200b || cp === 0x200e || cp === 0x200f || cp === 0x00ad) return "BN";
  if (cp < 0x0020 || cp === 0x007f) return "BN";

  // Strong left-to-right: everything with a cased or syllabic identity.
  if (inRange(cp, 0x0041, 0x005a) || inRange(cp, 0x0061, 0x007a)) return "L";
  if (inRange(cp, 0x00aa, 0x00aa) || inRange(cp, 0x00b5, 0x00b5)) return "L";
  if (inRange(cp, 0x00c0, 0x02ff) || inRange(cp, 0x0370, 0x058f)) return "L";
  if (inRange(cp, 0x0900, 0x1fff) || inRange(cp, 0x2c00, 0x2dff)) return "L";
  if (inRange(cp, 0x2e80, 0xd7ff) || inRange(cp, 0xf900, 0xfaff)) return "L";
  if (inRange(cp, 0xff21, 0xff3a) || inRange(cp, 0xff41, 0xff5a)) return "L";
  if (inRange(cp, 0xffa0, 0xffdf)) return "L";
  if (cp >= 0x10000 && cp < 0x10800) return "L";
  if (cp >= 0x1d000) return "L";
  if (cp >= 0x20000) return "L";

  return "ON";
}

/** Code points of `text`, so indices line up with the class array. */
function codePoints(text: string): number[] {
  const out: number[] = [];
  for (const character of text) out.push(character.codePointAt(0) ?? 0);
  return out;
}

/**
 * P2/P3 — the paragraph's base direction is that of its first strong
 * character, and left-to-right when it has none.
 */
export function baseDirection(text: string): Direction {
  for (const cp of codePoints(text)) {
    const type = bidiClassOf(cp);
    if (type === "L") return "ltr";
    if (type === "R" || type === "AL") return "rtl";
  }
  return "ltr";
}

/** A stretch of code points at one embedding level, from `levelRuns`. */
export type BidiRun = {
  /** Even is left-to-right, odd is right-to-left. */
  readonly level: number;
  /** Index of the first code point, in logical order. */
  readonly start: number;
  /** Count of code points. */
  readonly length: number;
};

/**
 * Resolves an embedding level for every code point.
 *
 * Returns one level per *code point*, not per code unit, so an astral
 * character counts once. `resolveLevels` and `reorder` share that convention
 * and `visualOrder` converts back to a string at the end.
 */
export function resolveLevels(text: string, forced?: Direction): number[] {
  const cps = codePoints(text);
  const base = (forced ?? baseDirection(text)) === "rtl" ? 1 : 0;
  const types: BidiClass[] = cps.map(bidiClassOf);
  const levels: number[] = cps.map(() => base);

  // W1 — a non-spacing mark takes the type of the character it follows.
  let previous: BidiClass = base === 1 ? "R" : "L";
  for (let i = 0; i < types.length; i++) {
    if (types[i] === "NSM") types[i] = previous;
    else previous = types[i] as BidiClass;
  }

  // W2 — a European number becomes Arabic when the last strong type was AL.
  let lastStrong: BidiClass = base === 1 ? "R" : "L";
  for (let i = 0; i < types.length; i++) {
    const type = types[i];
    if (type === "L" || type === "R" || type === "AL") lastStrong = type;
    else if (type === "EN" && lastStrong === "AL") types[i] = "AN";
  }

  // W3 — Arabic letters are plain right-to-left from here on.
  for (let i = 0; i < types.length; i++) if (types[i] === "AL") types[i] = "R";

  // W4 — a single separator between two numbers of the same kind joins them.
  for (let i = 1; i < types.length - 1; i++) {
    const type = types[i];
    const before = types[i - 1];
    const after = types[i + 1];
    if (type === "ES" && before === "EN" && after === "EN") types[i] = "EN";
    if (type === "CS" && before === "EN" && after === "EN") types[i] = "EN";
    if (type === "CS" && before === "AN" && after === "AN") types[i] = "AN";
  }

  // W5 — a run of terminators adjacent to European numbers becomes numeric.
  for (let i = 0; i < types.length; i++) {
    if (types[i] !== "ET") continue;
    let end = i;
    while (end < types.length && types[end] === "ET") end++;
    const before = i > 0 ? types[i - 1] : null;
    const after = end < types.length ? types[end] : null;
    if (before === "EN" || after === "EN") {
      for (let j = i; j < end; j++) types[j] = "EN";
    }
    i = end - 1;
  }

  // W6 — whatever separators and terminators are left are neutral.
  for (let i = 0; i < types.length; i++) {
    const type = types[i];
    if (type === "ES" || type === "ET" || type === "CS" || type === "BN") {
      types[i] = "ON";
    }
  }

  // W7 — a European number becomes left-to-right after a left-to-right strong.
  lastStrong = base === 1 ? "R" : "L";
  for (let i = 0; i < types.length; i++) {
    const type = types[i];
    if (type === "L" || type === "R") lastStrong = type;
    else if (type === "EN" && lastStrong === "L") types[i] = "L";
  }

  // N1/N2 — a run of neutrals takes the surrounding direction when both sides
  // agree, and the paragraph direction when they do not.
  const strongAt = (index: number): BidiClass | null => {
    const type = types[index];
    if (type === "L") return "L";
    if (type === "R" || type === "EN" || type === "AN") return "R";
    return null;
  };

  for (let i = 0; i < types.length; i++) {
    const type = types[i];
    if (type !== "ON" && type !== "WS" && type !== "S" && type !== "B") continue;
    let end = i;
    while (
      end < types.length &&
      (types[end] === "ON" ||
        types[end] === "WS" ||
        types[end] === "S" ||
        types[end] === "B")
    ) {
      end++;
    }
    const before = i > 0 ? strongAt(i - 1) : base === 1 ? "R" : "L";
    const after = end < types.length ? strongAt(end) : base === 1 ? "R" : "L";
    const resolved =
      before !== null && before === after ? before : base === 1 ? "R" : "L";
    for (let j = i; j < end; j++) types[j] = resolved;
    i = end - 1;
  }

  // I1/I2 — implicit levels.
  for (let i = 0; i < types.length; i++) {
    const type = types[i];
    if (base === 0) {
      if (type === "R") levels[i] = 1;
      else if (type === "AN" || type === "EN") levels[i] = 2;
      else levels[i] = 0;
    } else {
      if (type === "L" || type === "AN" || type === "EN") levels[i] = 2;
      else levels[i] = 1;
    }
  }

  // L1 — trailing whitespace returns to the paragraph level, so a right-to-left
  // line does not hang its trailing space off the wrong end.
  const original: BidiClass[] = cps.map(bidiClassOf);
  for (let i = levels.length - 1; i >= 0; i--) {
    const type = original[i];
    if (type === "WS" || type === "S" || type === "B" || type === "BN") levels[i] = base;
    else break;
  }

  return levels;
}

/** Contiguous stretches of equal level, in logical order. */
export function levelRuns(levels: readonly number[]): BidiRun[] {
  const runs: BidiRun[] = [];
  let start = 0;
  for (let i = 1; i <= levels.length; i++) {
    if (i === levels.length || levels[i] !== levels[start]) {
      runs.push({ level: levels[start] ?? 0, start, length: i - start });
      start = i;
    }
  }
  return runs;
}

/**
 * L2 — the visual order of code-point indices.
 *
 * From the highest level down to the lowest odd level, reverse every contiguous
 * stretch at or above that level. Reversing repeatedly rather than sorting is
 * not an optimisation: it is what produces the correct nesting when a Latin
 * quotation sits inside an Arabic sentence inside a Latin paragraph.
 */
export function reorder(levels: readonly number[]): number[] {
  const order = levels.map((_, index) => index);
  if (levels.length === 0) return order;

  const highest = Math.max(...levels);
  let lowestOdd = Number.MAX_SAFE_INTEGER;
  for (const level of levels) {
    if (level % 2 === 1) lowestOdd = Math.min(lowestOdd, level);
  }
  if (lowestOdd === Number.MAX_SAFE_INTEGER) return order;

  for (let level = highest; level >= lowestOdd; level--) {
    let i = 0;
    while (i < order.length) {
      if ((levels[order[i] as number] ?? 0) < level) {
        i++;
        continue;
      }
      let end = i;
      while (end < order.length && (levels[order[end] as number] ?? 0) >= level) end++;
      const slice = order.slice(i, end).reverse();
      order.splice(i, end - i, ...slice);
      i = end;
    }
  }
  return order;
}

/**
 * A piece of a line, from `visualSegments`. Segments come in visual order,
 * left to right; the characters inside one stay in logical order even when it
 * is `rtl`, because the font's shaper expects them so.
 */
export type VisualSegment = {
  readonly text: string;
  readonly direction: Direction;
  /** Code-point index of this segment's logical start. */
  readonly logicalStart: number;
};

/**
 * Cuts `text` into segments already in visual order, left to right.
 *
 * Each segment carries its own direction because the *contents* of a
 * right-to-left segment must still be handed to the font in logical order —
 * fontkit's Arabic shaper expects logical order and produces visual glyphs
 * itself. Reversing the characters here as well would undo the shaping and
 * produce disconnected letter forms. So: segments are ordered visually,
 * characters inside a segment are not touched.
 */
export function visualSegments(text: string, forced?: Direction): VisualSegment[] {
  if (text.length === 0) return [];
  const characters = [...text];
  const levels = resolveLevels(text, forced);
  const order = reorder(levels);

  const segments: VisualSegment[] = [];
  let index = 0;
  while (index < order.length) {
    const startIndex = order[index] as number;
    const level = levels[startIndex] ?? 0;
    const rtl = level % 2 === 1;

    // Walk while the visual order stays contiguous in the same direction.
    let end = index + 1;
    while (end < order.length) {
      const previous = order[end - 1] as number;
      const current = order[end] as number;
      if ((levels[current] ?? 0) !== level) break;
      if (rtl ? current !== previous - 1 : current !== previous + 1) break;
      end++;
    }

    const logicalIndices = order.slice(index, end) as number[];
    const first = rtl
      ? (logicalIndices[logicalIndices.length - 1] as number)
      : (logicalIndices[0] as number);
    const count = logicalIndices.length;
    segments.push({
      text: characters.slice(first, first + count).join(""),
      direction: rtl ? "rtl" : "ltr",
      logicalStart: first,
    });
    index = end;
  }
  return segments;
}

/**
 * The whole string reordered for display, as one string.
 *
 * Convenience for measurement and for tests. Drawing should use
 * `visualSegments`, which keeps the per-segment direction that a font needs.
 */
export function visualOrder(text: string, forced?: Direction): string {
  return visualSegments(text, forced)
    .map((segment) => segment.text)
    .join("");
}
