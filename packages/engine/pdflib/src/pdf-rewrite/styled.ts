import { type TextStyle, type TextStyleSpan } from "./model";
import { type FontEncoding, type Token, encodeLiteralString } from "../pdf-syntax";
import { arrayContent, bytesOf, fallbackBody, latin1Of } from "./encode";
import { fmt, locate, multiply, type Scan } from "./scan";
import { styleOperators, textUnits } from "./style";
import {
  type MutationGroup,
  type RewriteFailure,
  type RewriteInput,
  type StreamSplice,
  type TextSlot,
} from "./types";

/**
 * Styling some of a run's characters: one word in bold, a figure in red.
 *
 * A whole-run restyle brackets the show operator — new state before it, the
 * old state after — and never touches the glyphs. That cannot style half an
 * operator: `Tf` cannot go inside a string, or inside a `TJ` array. So an
 * operator with partly styled text is *rebuilt* as a sequence of shows, one
 * per stretch of characters set the same way, each with its own bracket:
 *
 *     [(The board met on )] TJ /F1b 14 Tf [(Tuesday)] TJ /F1 14 Tf [( and…)] TJ
 *
 * Two things keep that a vector edit rather than a re-typesetting:
 *
 * - **The glyphs are cut, not re-encoded.** Each code's bytes are copied as
 *   they were (`FontEncoding.codes` says where one code ends and the next
 *   begins), and the kerning numbers between them go with them. Consecutive
 *   shows advance the text position exactly as the one show did, so every
 *   character lands where it was — until a style that changes widths, like
 *   bold, pushes the rest of the line along, which is what it should do.
 * - **Only a change of face re-encodes**, because only then do the codes mean
 *   something else: a subset font's `<0035>` is "R" to it and "5" to
 *   Helvetica. That used to be written as-is, so bold on any Identity-H
 *   document came out as nonsense. Now the characters are encoded for the new
 *   face; when it cannot show one, the stretch keeps its own face and the run
 *   is reported rather than garbled.
 *
 * The same rebuild serves a run whose line was re-worded: its replacement
 * text is set stretch by stretch in the styles the editor attached to it.
 */

/** A style change that puts characters in another face. */
const changesFace = (style: TextStyle): boolean =>
  typeof style.fontFamily === "string" && style.fontFamily.length > 0;

const withoutFace = (style: TextStyle): TextStyle => {
  const { fontFamily: _family, bold: _bold, italic: _italic, ...rest } = style;
  return rest;
};

/** A style as a string two equal styles share. */
const styleKey = (style: TextStyle | null): string =>
  style === null
    ? ""
    : JSON.stringify(
        Object.entries(style)
          .filter(([, value]) => value !== undefined && value !== null)
          .sort(([a], [b]) => (a < b ? -1 : 1))
      );

/** A run's own style with a part's style over it; `null` removes a key. */
function over(base: TextStyle, part: TextStyle | undefined): TextStyle {
  if (!part) return base;
  const merged: Record<string, unknown> = { ...base, ...part };
  for (const [key, value] of Object.entries(part)) {
    if (value === null) delete merged[key];
  }
  return merged as TextStyle;
}

const spanAt = (spans: readonly TextStyleSpan[], at: number): TextStyleSpan | undefined =>
  spans.find((span) => span.start <= at && at < span.end);

const instructionKey = (streamId: string, index: number): string =>
  `${streamId}#${index}`;

const isSpace = (ch: string | undefined): boolean => ch !== undefined && /\s/.test(ch);

/**
 * Where each character of a run's text sits in the page text, or -1.
 *
 * The run was found whitespace-tolerantly — pdf.js reports a space between
 * two operators that the stream never wrote — so the two are aligned one
 * character at a time: a stretch of whitespace in the run matches any
 * stretch in the page, including none.
 */
export function alignRun(
  runText: string,
  pageText: string,
  start: number,
  end: number
): number[] {
  const out: number[] = [];
  const lead = runText.length - runText.trimStart().length;
  let p = start;
  for (let i = 0; i < runText.length; i++) {
    const ch = runText[i];
    if (i < lead || p >= end) {
      out.push(-1);
      continue;
    }
    if (isSpace(ch)) {
      out.push(isSpace(pageText[p]) ? p++ : -1);
      // The end of the run's whitespace: the page's extra whitespace goes too.
      if (!isSpace(runText[i + 1])) while (p < end && isSpace(pageText[p])) p++;
      continue;
    }
    while (p < end && isSpace(pageText[p])) p++;
    out.push(pageText[p] === ch ? p : -1);
    p++;
  }
  return out;
}

/** What `planStyled` decided, for the emitters below. */
export type StyledPlan = {
  /** Instructions to rebuild stretch by stretch, by `streamId#index`. */
  readonly keys: ReadonlySet<string>;
  /** How each original character is set, by its position in the page text. */
  readonly chars: ReadonlyMap<number, TextStyle>;
  /** By edit index: how that edit's replacement text is set. */
  readonly edits: ReadonlyMap<
    number,
    { readonly style: TextStyle; readonly spans: readonly TextStyleSpan[] }
  >;
  /** Runs whose partial styles have nowhere to go. */
  readonly unresolved: readonly string[];
  /** Which runs' styles each rebuilt instruction carries, to report them. */
  readonly owners: ReadonlyMap<string, readonly string[]>;
};

/** The face a style resolves to, and how to write characters in it. */
function faceFor(
  style: TextStyle,
  slot: TextSlot,
  input: RewriteInput
): { name: string; encode(text: string): Uint8Array | null } | null {
  if (!changesFace(style) || !input.encoderFor) return null;
  const name = input.resolveFont?.(
    style.fontFamily as string,
    style.bold === true,
    style.italic === true
  );
  if (!name || name === slot.fontName) return null;
  const encode = input.encoderFor(name);
  return encode ? { name, encode } : null;
}

const sameBytes = (
  a: Uint8Array | null | undefined,
  b: Uint8Array | undefined
): boolean =>
  !!a && !!b && a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * Which instructions need rebuilding, and how every character is set.
 *
 * An instruction is rebuilt when a run in it is styled in part, or when its
 * style changes face and the new face spells the characters differently. The
 * second is decided by encoding them: where both spell them the same — a
 * WinAnsi document made bold in Helvetica — the plain bracket is still right
 * and still byte-identical, and nothing changes.
 */
export function planStyled(
  scanned: Scan,
  input: RewriteInput,
  groups: readonly MutationGroup[],
  ordinalHint: (runId: string) => number
): StyledPlan {
  const keys = new Set<string>();
  const chars = new Map<number, TextStyle>();
  const edits = new Map<number, { style: TextStyle; spans: readonly TextStyleSpan[] }>();
  const unresolved = new Set<string>();
  const owners = new Map<string, string[]>();

  const rebuildable = (slot: TextSlot): boolean => {
    const operator = scanned.instructions.get(slot.streamId)?.[slot.instructionIndex]
      ?.operator;
    return operator === "Tj" || operator === "TJ";
  };
  const fontOf = (slot: TextSlot): FontEncoding | undefined =>
    input.streams.find((stream) => stream.id === slot.streamId)?.fonts.get(slot.fontName);
  const mark = (slots: readonly TextSlot[], runId: string, partial: boolean) => {
    for (const slot of slots) {
      const key = instructionKey(slot.streamId, slot.instructionIndex);
      if (rebuildable(slot)) {
        keys.add(key);
        owners.set(key, [...new Set([...(owners.get(key) ?? []), runId])]);
      } else if (partial) {
        unresolved.add(runId);
      }
    }
  };

  for (const entry of input.styles ?? []) {
    const spans = entry.spans ?? [];
    const editIndex = input.edits.findIndex((edit) => edit.runId === entry.runId);

    if (editIndex >= 0) {
      // A re-worded run: its style goes with the new text.
      edits.set(editIndex, { style: entry.style, spans });
      const own = groups.filter((group) => group.edit === editIndex);
      const slots = own.flatMap((group) => group.slots);
      const reencode = own.some((group) => {
        const anchor = group.slots[0];
        if (!anchor) return false;
        const face = faceFor(entry.style, anchor, input);
        if (!face) return false;
        return !sameBytes(
          face.encode(group.text),
          fontOf(anchor)?.encode(group.text) ?? undefined
        );
      });
      if (spans.length > 0 || reencode) mark(slots, entry.runId, spans.length > 0);
      continue;
    }

    const match = locate(scanned, entry.text, ordinalHint(entry.runId));
    if (!match) continue; // `restyleSlots` reports a run it cannot find.
    const at = alignRun(entry.text, scanned.pageText, match.start, match.end);
    at.forEach((position, index) => {
      if (position >= 0)
        chars.set(position, over(entry.style, spanAt(spans, index)?.style));
    });
    // Whitespace the page has and the run does not takes the run's own style.
    for (let position = match.start; position < match.end; position++) {
      if (!chars.has(position)) chars.set(position, entry.style);
    }

    const covered = scanned.slots.filter(
      (slot) => slot.textStart < match.end && slot.textEnd > match.start
    );
    const reencode = covered.some((slot) => {
      const face = faceFor(entry.style, slot, input);
      return face !== null && !sameBytes(face.encode(slot.text), slot.token.bytes);
    });
    if (spans.length > 0 || reencode) mark(covered, entry.runId, spans.length > 0);
  }

  return { keys, chars, edits, unresolved: [...unresolved], owners };
}

// ---- emitting ------------------------------------------------------------------------

type Piece =
  | { readonly kind: "kern"; readonly raw: string }
  | {
      readonly kind: "text";
      readonly text: string;
      /** The codes exactly as the stream had them; absent for new text. */
      readonly bytes?: Uint8Array;
      readonly style: TextStyle | null;
    };

/** The codes in `bytes`, from the encoding when it can say, else fixed steps. */
function codesOf(
  own: FontEncoding | undefined,
  bytes: Uint8Array
): readonly { start: number; end: number; text: string }[] {
  const exact = own?.codes?.(bytes);
  if (exact) return exact;
  const width = Math.max(1, own?.bytesPerCode ?? 1);
  const out: { start: number; end: number; text: string }[] = [];
  for (let start = 0; start < bytes.length; start += width) {
    const end = Math.min(bytes.length, start + width);
    out.push({ start, end, text: own?.decode(bytes.subarray(start, end)) ?? "" });
  }
  return out;
}

/** An original string operand, cut where the style of its characters changes. */
function originalPieces(
  slot: TextSlot,
  own: FontEncoding | undefined,
  styleAt: (position: number) => TextStyle | null
): Piece[] {
  const bytes = slot.token.bytes;
  if (!bytes) return [];
  const pieces: { text: string; bytes: number[]; style: TextStyle | null }[] = [];
  let offset = 0;
  let previous: TextStyle | null = null;
  for (const code of codesOf(own, bytes)) {
    // A code that stands for no text (an unmapped glyph) goes with its left
    // neighbour; one standing for several (a ligature) with its first.
    const style: TextStyle | null =
      code.text.length > 0 ? styleAt(slot.textStart + offset) : previous;
    offset += code.text.length;
    previous = style;
    const last = pieces[pieces.length - 1];
    const slice = Array.from(bytes.subarray(code.start, code.end));
    if (last && styleKey(last.style) === styleKey(style)) {
      last.text += code.text;
      last.bytes.push(...slice);
    } else {
      pieces.push({ text: code.text, bytes: slice, style });
    }
  }
  return pieces.map((piece) => ({
    kind: "text",
    text: piece.text,
    bytes: Uint8Array.from(piece.bytes),
    style: piece.style,
  }));
}

/** New text, cut where its style changes. */
function newPieces(text: string, styleAt: (index: number) => TextStyle | null): Piece[] {
  const pieces: { text: string; style: TextStyle | null }[] = [];
  for (let index = 0; index < text.length; index++) {
    const style = styleAt(index);
    const last = pieces[pieces.length - 1];
    if (last && styleKey(last.style) === styleKey(style)) last.text += text[index];
    else pieces.push({ text: text[index] ?? "", style });
  }
  return pieces.map((piece) => ({ kind: "text", ...piece }));
}

/**
 * Shows for a sequence of pieces: one bracketed show per stretch set alike.
 *
 * Null when a character can be shown in no face at all, which the caller
 * reports exactly as an unstyled edit would.
 */
function emitPieces(
  pieces: readonly Piece[],
  anchor: TextSlot,
  input: RewriteInput,
  own: FontEncoding | undefined,
  adjustEm: number,
  notes: { fallback: boolean; faceDropped: boolean }
): string | null {
  /*
   * A re-justified line's word gap goes after every space. `arrayContent`
   * writes it between the pieces it cuts one string into; where a space ends
   * a stretch — the next word is bold — it is written after the space here,
   * or the words either side of the change of style closed up.
   */
  const step = Math.round(adjustEm * 1000);
  const trailing = new Set<Piece>();
  if (step !== 0) {
    pieces.forEach((piece, index) => {
      if (
        piece.kind === "text" &&
        !piece.bytes &&
        piece.text.endsWith(" ") &&
        pieces.slice(index + 1).some((next) => next.kind === "text")
      ) {
        trailing.add(piece);
      }
    });
  }
  const gap = (piece: Piece): string => (trailing.has(piece) ? `${-step}` : "");

  // Stretches: consecutive text pieces set alike, with the kerning between.
  const stretches: { style: TextStyle | null; pieces: Piece[] }[] = [];
  for (const piece of pieces) {
    const last = stretches[stretches.length - 1];
    if (piece.kind === "kern") {
      if (last) last.pieces.push(piece);
      else stretches.push({ style: null, pieces: [piece] });
      continue;
    }
    if (last && styleKey(last.style) === styleKey(piece.style)) last.pieces.push(piece);
    else stretches.push({ style: piece.style, pieces: [piece] });
  }

  const literal = (bytes: Uint8Array): string => latin1Of(encodeLiteralString(bytes));
  const out: string[] = [];
  for (const stretch of stretches) {
    let face = stretch.style ? faceFor(stretch.style, anchor, input) : null;
    const encodeAll = (encode: (text: string) => Uint8Array | null): string[] | null => {
      const parts: string[] = [];
      for (const piece of stretch.pieces) {
        if (piece.kind === "kern") {
          parts.push(piece.raw);
        } else if (piece.bytes) {
          const bytes = encode(piece.text);
          if (!bytes) return null;
          parts.push(literal(bytes));
        } else {
          // New text keeps its word gaps in a new face too.
          const content = arrayContent(encode, piece.text, adjustEm);
          if (content === null) return null;
          parts.push(content + gap(piece));
        }
      }
      return parts;
    };
    const parts = face ? encodeAll(face.encode) : null;
    if (face && !parts) {
      // The new face cannot show one of these characters: this stretch keeps
      // its own face, and the run says its change was not applied in full.
      notes.faceDropped = true;
      face = null;
    }

    const body: string[] = [];
    if (parts) {
      body.push(`[${parts.join(" ")}] TJ`);
    } else {
      // The stretch's own face: original codes as they were; new text encoded,
      // with the fallback face for what the document's font lacks.
      const size = stretch.style?.size
        ? stretch.style.size / textUnits(anchor).y
        : anchor.fontSize;
      let array: string[] = [];
      const flush = () => {
        if (array.length > 0) body.push(`[${array.join(" ")}] TJ`);
        array = [];
      };
      for (const piece of stretch.pieces) {
        if (piece.kind === "kern") {
          array.push(piece.raw);
          continue;
        }
        if (piece.bytes) {
          array.push(literal(piece.bytes));
          continue;
        }
        const content = arrayContent(
          (text) => (own?.complete ? own.encode(text) : null),
          piece.text,
          adjustEm
        );
        if (content !== null) {
          array.push(content + gap(piece));
          continue;
        }
        flush();
        const fallback = fallbackBody(anchor, piece.text, input, own, adjustEm, size);
        if (!fallback) return null;
        notes.fallback = true;
        body.push(fallback);
        if (trailing.has(piece)) body.push(`[${-step}] TJ`);
      }
      flush();
    }

    const style = stretch.style && !face ? withoutFace(stretch.style) : stretch.style;
    const operators = style
      ? styleOperators(anchor, style, input.resolveFont, "TJ")
      : null;
    out.push(
      operators
        ? `${operators.splice.before} ${body.join(" ")} ${operators.splice.after}`
        : body.join(" ")
    );
  }
  return out.join(" ");
}

/** The items of a show operator in order: a `TJ` array's, or a `Tj`'s one string. */
function itemsOf(scanned: Scan, streamId: string, index: number): readonly Token[] {
  const instruction = scanned.instructions.get(streamId)?.[index];
  if (!instruction) return [];
  if (instruction.operator === "TJ") {
    return instruction.operands.find((token) => token.kind === "array")?.items ?? [];
  }
  return instruction.operands.filter(
    (token) => token.kind === "string" || token.kind === "hexstring"
  );
}

/**
 * An instruction nobody re-worded, rebuilt stretch by stretch.
 *
 * Every original code is copied as it was; only a stretch in a new face is
 * re-encoded. The instruction is replaced whole, and `restyleSlots` leaves it
 * alone, because each stretch already carries its complete style.
 */
export function rebuildInstruction(
  scanned: Scan,
  input: RewriteInput,
  streamId: string,
  index: number,
  plan: StyledPlan
): { splice: StreamSplice; faceDropped: boolean } | null {
  const stream = input.streams.find((candidate) => candidate.id === streamId);
  const instruction = scanned.instructions.get(streamId)?.[index];
  const slots = scanned.slots.filter(
    (slot) => slot.streamId === streamId && slot.instructionIndex === index
  );
  const anchor = slots[0];
  if (!stream || !instruction || !anchor) return null;
  const own = stream.fonts.get(anchor.fontName);
  const styleAt = (position: number) => plan.chars.get(position) ?? null;

  const pieces: Piece[] = [];
  for (const item of itemsOf(scanned, streamId, index)) {
    if (item.kind === "number") {
      pieces.push({
        kind: "kern",
        raw: latin1Of(stream.content.subarray(item.start, item.end)),
      });
      continue;
    }
    const slot = slots.find((candidate) => candidate.token === item);
    if (slot) pieces.push(...originalPieces(slot, own, styleAt));
  }

  const notes = { fallback: false, faceDropped: false };
  const body = emitPieces(pieces, anchor, input, own, 0, notes);
  if (body === null) return null;
  return {
    splice: {
      streamId,
      start: instruction.start,
      end: instruction.end,
      replacement: bytesOf(body),
    },
    faceDropped: notes.faceDropped,
  };
}

/**
 * An instruction with a re-worded run in it, where the new text carries
 * styles — partial ones, or a face whose codes differ from the document's.
 *
 * The same shape as `emitInstruction`'s own rebuild: untouched operands kept
 * as they were, each changed group set as its new text, and any lines a
 * re-flow added appended in a text object of their own. The difference is
 * that every stretch is set in its style.
 */
export function emitStyledInstruction(
  scanned: Scan,
  input: RewriteInput,
  groups: readonly MutationGroup[],
  plan: StyledPlan
):
  | { splices: StreamSplice[]; fallbackEdits: number[]; faceDropped: boolean }
  | RewriteFailure
  | null {
  const first = groups[0];
  const anchor = first?.slots[0];
  if (!first || !anchor) return null;
  const stream = input.streams.find((candidate) => candidate.id === first.streamId);
  const instructions = scanned.instructions.get(first.streamId);
  const instruction = instructions?.[first.instructionIndex];
  if (!stream || !instructions || !instruction) return null;
  if (instruction.operator !== "TJ" && instruction.operator !== "Tj") return null;
  const own = stream.fonts.get(anchor.fontName);

  /*
   * How each character of a group's text is set, by where it came from: the
   * replacement's in the edit's style and its parts, an original character
   * in what it had.
   */
  const styleIn =
    (group: MutationGroup) =>
    (at: number): TextStyle | null => {
      const origin = group.origins[at];
      if (origin === undefined) return null;
      if (origin >= 0) return plan.chars.get(origin) ?? null;
      const edit = plan.edits.get(group.edit);
      if (!edit) return null;
      return over(edit.style, spanAt(edit.spans, -1 - origin)?.style);
    };

  const notes = { fallback: false, faceDropped: false };
  const fallbackEdits: number[] = [];
  const splices: StreamSplice[] = [];
  const noGlyph: RewriteFailure = {
    code: "no-glyph",
    reason: "replacement text has no glyph in the original or the fallback font",
    detail: `font ${anchor.fontName}`,
    fontName: anchor.fontName,
  };

  // Lines a re-flow added, in a text object after this one — as emitInstruction,
  // stepped down by the pitch of the size they are set in.
  const appended: string[] = [];
  for (const group of groups) {
    const lines = group.text.split("\n");
    if (lines.length < 2) continue;
    const sized = plan.edits.get(group.edit)?.style.size;
    const size = sized ? sized / textUnits(anchor).y : anchor.fontSize || 1;
    const step = (group.layout?.leadingEm ?? 1.2) * size;
    const start = multiply([1, 0, 0, 1, 0, -step], anchor.tlm);
    const styleOf = styleIn(group);
    const out: string[] = [];
    let offset = (lines[0]?.length ?? 0) + 1;
    for (const [index, text] of lines.slice(1).entries()) {
      const lineStart = offset;
      offset += text.length + 1;
      const adjust = group.layout?.spaceAdjustEm[index + 1] ?? 0;
      const before = notes.fallback;
      const body = emitPieces(
        newPieces(text, (at) => styleOf(lineStart + at)),
        anchor,
        input,
        own,
        adjust,
        notes
      );
      if (body === null) return noGlyph;
      if (notes.fallback && !before) fallbackEdits.push(group.edit);
      out.push(index === 0 ? body : `0 ${fmt(-step)} Td ${body}`);
    }
    appended.push(
      `q BT /${anchor.fontName} ${fmt(anchor.fontSize || 1)} Tf ${start.map(fmt).join(" ")} Tm ${out.join(" ")} ET Q`
    );
  }
  if (appended.length > 0) {
    const et = instructions.findIndex(
      (candidate, index) => index > first.instructionIndex && candidate.operator === "ET"
    );
    const at = et >= 0 ? (instructions[et]?.end ?? instruction.end) : instruction.end;
    splices.push({
      streamId: first.streamId,
      start: at,
      end: at,
      replacement: bytesOf(`\n${appended.join("\n")}`),
    });
  }

  // The instruction itself: untouched operands kept, each group its first line.
  // The groups are in operand order and never share one; the caller checks.
  const slots = scanned.slots.filter(
    (slot) =>
      slot.streamId === first.streamId && slot.instructionIndex === first.instructionIndex
  );
  const items = itemsOf(scanned, first.streamId, first.instructionIndex);
  const pieces: Piece[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item) continue;
    const group = groups.find((candidate) => candidate.slots[0]?.token === item);
    if (group) {
      const firstLine = group.text.split("\n")[0] ?? "";
      pieces.push(...newPieces(firstLine, styleIn(group)));
      const last = group.slots[group.slots.length - 1]?.token;
      while (i < items.length && items[i] !== last) i++;
      continue;
    }
    if (item.kind === "number") {
      pieces.push({
        kind: "kern",
        raw: latin1Of(stream.content.subarray(item.start, item.end)),
      });
      continue;
    }
    const slot = slots.find((candidate) => candidate.token === item);
    if (slot) pieces.push(...originalPieces(slot, own, (p) => plan.chars.get(p) ?? null));
  }
  const adjust = first.layout?.spaceAdjustEm[0] ?? 0;
  const before = notes.fallback;
  const body = emitPieces(pieces, anchor, input, own, adjust, notes);
  if (body === null) return noGlyph;
  if (notes.fallback && !before) fallbackEdits.push(...groups.map((group) => group.edit));
  splices.push({
    streamId: first.streamId,
    start: instruction.start,
    end: instruction.end,
    replacement: bytesOf(body),
  });
  return { splices, fallbackEdits, faceDropped: notes.faceDropped };
}
