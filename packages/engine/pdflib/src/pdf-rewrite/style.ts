import { type TextStyle, type TextStyleEdit } from "./model";
import { multiply, fmt, locate, type Scan } from "./scan";
import { type RewriteInput, type StreamSplice, type TextSlot } from "./types";

/**
 * Restyling: new text state before a show operator, the old state after it.
 *
 * A style change never touches the glyphs. It writes `Tf`, `Tc`, `Ts` and a
 * fill colour in front of the instruction that shows the run, and writes the
 * previous values back immediately after, so every operator that follows sees
 * the stream exactly as it was. That "put it back" step is not optional and
 * cannot be done with `q`/`Q`: those are forbidden between `BT` and `ET`, and
 * text state is not graphics state anyway. Getting it wrong recolours the rest
 * of the page, which is precisely the class of bug this whole package exists
 * to avoid.
 *
 * Changing the *face* needs a resource name for a font the page may not carry;
 * `resolveFont` supplies one, and when it cannot the run keeps its own face and
 * the change is reported rather than dropped in silence. Size, colour, spacing
 * and rise need nothing from outside: they are operands.
 *
 * `offsetX` and `offsetY` move the line: a `TJ` of numbers before the show and
 * its opposite after for the horizontal part, `Ts` for the vertical. That is
 * how indent, alignment and a moved paragraph reach the file without rewriting
 * the text matrix the producer chose.
 */
export type StyleSplice = { readonly before: string; readonly after: string };

export function styleOperators(
  slot: TextSlot,
  style: TextStyle,
  resolveFont: RewriteInput["resolveFont"],
  operator: string
): { splice: StyleSplice; usedFont: boolean } | null {
  const before: string[] = [];
  const after: string[] = [];
  const units = textUnits(slot);

  // --- face and size, both operands of the one `Tf` --------------------
  const wantsFace =
    style.fontFamily !== undefined ||
    style.bold !== undefined ||
    style.italic !== undefined;
  const wantsSize = style.size !== undefined && style.size !== null;
  let usedFont = false;

  let name = slot.fontName;
  if (wantsFace && style.fontFamily) {
    const resolved = resolveFont?.(
      style.fontFamily,
      style.bold === true,
      style.italic === true
    );
    // No face available: keep the document's own rather than substituting
    // something the caller did not choose.
    if (resolved) {
      name = resolved;
      usedFont = true;
    }
  }
  // Points on the page, as the bar shows them, into the `Tf` operand.
  const size = wantsSize ? (style.size as number) / units.y : slot.fontSize;
  const sizeChanged = Math.abs(size - slot.fontSize) > 1e-4;
  if (name !== slot.fontName || sizeChanged) {
    before.push(`/${name} ${fmt(size)} Tf`);
  }

  if (style.letterSpacing !== undefined && style.letterSpacing !== null) {
    // `Tc` is added to every glyph's advance *before* the text matrix and the
    // horizontal scaling are applied, so both have to be divided out.
    const tc = style.letterSpacing / (units.x * slot.horizontalScale);
    if (Math.abs(tc - slot.charSpacing) > 1e-4) {
      before.push(`${fmt(tc)} Tc`);
      after.push(`${fmt(slot.charSpacing)} Tc`);
    }
  }

  /*
   * Where the line goes: `offsetX`/`offsetY` are a shift in page points, for
   * alignment, indent and leading.
   *
   * They used to be a `Td` before the show and its negation after. That moves
   * the *line matrix*, and resetting it after the show also threw away the
   * show's own advance — so on any line drawn by more than one operator (a
   * word in bold, a change of font mid-sentence), the next operator started
   * back at the left margin, on top of the text before it.
   *
   * Now nothing positional is touched. The horizontal part is a `TJ` of
   * numbers alone before the show and its opposite after: it moves the glyphs
   * and nothing else, and leaves the text matrix exactly where the show would
   * have left it. The vertical part rides on `Ts`, which by definition moves
   * glyphs off their baseline without moving anything that follows. Every run
   * on the line carries the same shift (`paragraphOffsets`), so the whole line
   * moves as one, however many operators drew it.
   */
  const shift = toTextSpace(units.linear, style.offsetX ?? 0, style.offsetY ?? 0);
  const riseText =
    (style.rise !== undefined && style.rise !== null ? style.rise / units.y : slot.rise) +
    shift.y;
  if (Math.abs(riseText - slot.rise) > 1e-4) {
    before.push(`${fmt(riseText)} Ts`);
    after.push(`${fmt(slot.rise)} Ts`);
  }

  const fill = fillOperator(style.color);
  if (fill && fill !== slot.fill) {
    before.push(fill);
    after.push(slot.fill);
  }

  if (Math.abs(shift.x) > 1e-4 && Math.abs(size * slot.horizontalScale) > 1e-9) {
    if (operator === "Tj" || operator === "TJ") {
      // A `TJ` number moves by -n/1000 of the size in force *at that moment*,
      // so the pair is written inside the `Tf` bracket and uses the new size.
      const n = (-shift.x * 1000) / (size * slot.horizontalScale);
      before.push(`[${fmt(n)}] TJ`);
      after.unshift(`[${fmt(-n)}] TJ`);
    } else {
      // `'` and `"` move to a new line themselves, which would discard a
      // leading `TJ` shift, so these keep the line-matrix form — in text
      // units now, not points.
      before.push(`${fmt(shift.x)} 0 Td`);
      after.unshift(`${fmt(-shift.x)} 0 Td`);
    }
  }

  // Restored last, after anything that depended on the new size.
  if (name !== slot.fontName || sizeChanged) {
    after.push(`/${slot.fontName} ${fmt(slot.fontSize)} Tf`);
  }

  if (before.length === 0) return null;
  return { splice: { before: before.join(" "), after: after.join(" ") }, usedFont };
}

/**
 * How many page points one unit of this slot's text space is, along each
 * axis, and the linear part of the text-to-page map.
 *
 * `Tm` and the CTM compose; either may scale, and Quartz output does both — a
 * 12-point line is `12 0 0 -12 … Tm` under a `1 0 0 -1 0 792 cm` flip. The
 * lengths of the mapped unit vectors are the scales, whatever the rotation.
 */
export function textUnits(slot: TextSlot): {
  x: number;
  y: number;
  linear: readonly [number, number, number, number];
} {
  const m = multiply(slot.tlm, slot.ctm);
  const x = Math.hypot(m[0], m[1]);
  const y = Math.hypot(m[2], m[3]);
  return {
    x: x > 1e-9 ? x : 1,
    y: y > 1e-9 ? y : 1,
    linear: [m[0], m[1], m[2], m[3]],
  };
}

/** A displacement in page points, as the text space it will be written in. */
export function toTextSpace(
  linear: readonly [number, number, number, number],
  dx: number,
  dy: number
): { x: number; y: number } {
  if (dx === 0 && dy === 0) return { x: 0, y: 0 };
  const [a, b, c, d] = linear;
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) return { x: 0, y: 0 };
  // Row vectors: (tx, ty) · [[a, b], [c, d]] = (dx, dy).
  return { x: (dx * d - dy * c) / det, y: (dy * a - dx * b) / det };
}

/** `#rrggbb` as a PDF fill. Anything unparseable leaves the colour alone. */
export function fillOperator(color: string | null | undefined): string | null {
  if (!color) return null;
  const hex = /^#?([0-9a-f]{6})$/i.exec(color.trim());
  if (!hex?.[1]) return null;
  const n = Number.parseInt(hex[1], 16);
  const channel = (shift: number) => fmt(((n >> shift) & 0xff) / 255);
  return `${channel(16)} ${channel(8)} ${channel(0)} rg`;
}

/**
 * The instructions a set of style edits covers, and the bytes to splice.
 *
 * One splice pair per *instruction*, not per slot: a kerned line is one `TJ`
 * whose operands are many slots, and bracketing each of them separately would
 * write the same `Tf` a dozen times and restore it a dozen times.
 */
export function restyleSlots(
  scanned: Scan,
  styles: readonly TextStyleEdit[],
  resolveFont: RewriteInput["resolveFont"],
  ordinalHint: (runId: string) => number,
  /** Instructions `styled.ts` rebuilds, which carry their style themselves. */
  rebuilt: ReadonlySet<string> = new Set()
): { splices: StreamSplice[]; applied: string[]; unresolved: string[] } {
  const splices: StreamSplice[] = [];
  const applied: string[] = [];
  const unresolved: string[] = [];
  // An instruction restyled twice would get two brackets; the first wins.
  const bracketed = new Set<string>();

  for (const style of styles) {
    const match = locate(scanned, style.text, ordinalHint(style.runId));
    if (!match) {
      unresolved.push(style.runId);
      continue;
    }
    const covered = scanned.slots.filter(
      (slot) => slot.textStart < match.end && slot.textEnd > match.start
    );
    const first = covered[0];
    if (!first) {
      unresolved.push(style.runId);
      continue;
    }

    const key = `${first.streamId}#${first.instructionIndex}`;
    if (bracketed.has(key) || rebuilt.has(key)) continue;

    const instructions = scanned.instructions.get(first.streamId) ?? [];
    const instruction = instructions[first.instructionIndex];
    if (!instruction) {
      unresolved.push(style.runId);
      continue;
    }

    const operators = styleOperators(
      first,
      style.style,
      resolveFont,
      instruction.operator
    );
    if (!operators) continue;

    bracketed.add(key);
    applied.push(style.runId);
    const encoder = new TextEncoder();
    // Two zero-width splices: one at the instruction's first byte, one past
    // its last. The instruction itself is never touched, which is what keeps
    // the glyphs and their kerning byte-identical.
    splices.push({
      streamId: first.streamId,
      start: instruction.start,
      end: instruction.start,
      replacement: encoder.encode(`${operators.splice.before} `),
    });
    splices.push({
      streamId: first.streamId,
      start: instruction.end,
      end: instruction.end,
      replacement: encoder.encode(` ${operators.splice.after}`),
    });
  }

  return { splices, applied, unresolved };
}
