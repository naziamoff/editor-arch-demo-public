import { type Matrix, onMarkedLine, type Rect } from "./model";
import {
  type FontEncoding,
  type Instruction,
  type Token,
  encodeLiteralString,
  nameKey,
} from "../pdf-syntax";
import { latin1Of } from "./encode";
import { IDENTITY, findAll, fmt, multiply, type Scan } from "./scan";
import {
  type Match,
  type MutationGroup,
  type StreamSplice,
  type TextSlot,
} from "./types";

/**
 * Redactions, taken out of the text about to be written.
 *
 * A redaction is a set of stretches of the page text, and whatever writes an
 * operand back has to leave them out: an edit's group over the same operand,
 * or a group of the redaction's own where nothing else touches it. Each
 * operand is written by exactly one group, so no change is ever written back
 * over another — which is how redacted words used to come back.
 */

/** The page-text positions from `from` up to `to`. */
export const positions = (from: number, to: number): number[] =>
  Array.from({ length: Math.max(0, to - from) }, (_, at) => from + at);

/**
 * A group with every redacted character taken out.
 *
 * A redacted string can be in text about to be written two ways: as original
 * characters inside a redacted stretch of the page, or spelled again by an
 * edit's replacement — the paragraph editor re-words a line from its runs, so
 * a line re-worded after a redaction carries the redacted words in its new
 * text. Both go, and so does any occurrence the removal itself leaves behind:
 * taking "12" out of "1122" leaves "12". A line break inside a removal stays,
 * so a re-flowed paragraph keeps its lines.
 */
export function withoutRedacted(
  group: MutationGroup,
  redacted: (position: number) => boolean,
  targets: readonly string[]
): MutationGroup {
  let text = "";
  let origins: number[] = [];
  group.origins.forEach((origin, at) => {
    if (origin >= 0 && redacted(origin)) return;
    text += group.text[at] ?? "";
    origins.push(origin);
  });
  for (;;) {
    const drop = new Set<number>();
    for (const target of targets) {
      for (const match of findAll(text, target)) {
        for (let at = match.start; at < match.end; at++) {
          if (text[at] !== "\n") drop.add(at);
        }
      }
    }
    if (drop.size === 0) break;
    let kept = "";
    const keptOrigins: number[] = [];
    for (let at = 0; at < text.length; at++) {
      if (drop.has(at)) continue;
      kept += text[at] ?? "";
      keptOrigins.push(origins[at] ?? 0);
    }
    text = kept;
    origins = keptOrigins;
  }
  return { ...group, text, origins };
}

/**
 * One edit's groups with any copy of a string redacted elsewhere on the page
 * that the edit added taken out.
 *
 * The copies the edit's operands already had stay — the same name on a line
 * nobody marked. But the paragraph editor re-words a whole paragraph, so a
 * redacted word it re-flows onto another line arrives there as new text, and
 * was written back into the file with the proof, which reads only the marked
 * line, none the wiser. The surplus goes, the copies the edit wrote first.
 *
 * Counted over the whole edit, not group by group: an edit's replacement is
 * written into its first operand and the others are emptied, so a line drawn
 * as "(Signed ) Tj (John Smith) Tj" and edited to "Signed by John Smith" has
 * the name once before and once after — counted per operand, the first had
 * none, and the name went from a line nobody had marked.
 */
export function withoutAdded(
  groups: readonly MutationGroup[],
  added: readonly string[]
): MutationGroup[] {
  if (added.length === 0 || groups.length === 0) return [...groups];
  const had = groups.flatMap((group) => group.slots.map((slot) => slot.text)).join("");
  let texts = groups.map((group) => group.text);
  let origins = groups.map((group) => [...group.origins]);
  for (let changed = true; changed;) {
    changed = false;
    for (const target of added) {
      const text = texts.join("");
      const every = origins.flat();
      const matches = findAll(text, target);
      const surplus = matches.length - findAll(had, target).length;
      if (surplus <= 0) continue;
      const written = (match: Match) =>
        every.slice(match.start, match.end).some((origin) => origin < 0);
      const drop = new Set<number>();
      for (const match of [...matches]
        .sort((a, b) => Number(written(b)) - Number(written(a)))
        .slice(0, surplus)) {
        for (let at = match.start; at < match.end; at++) {
          if (text[at] !== "\n") drop.add(at);
        }
      }
      if (drop.size === 0) continue;
      // Back into each group's own stretch of the joined text.
      let offset = 0;
      const nextTexts: string[] = [];
      const nextOrigins: number[][] = [];
      texts.forEach((own, index) => {
        let kept = "";
        const keptOrigins: number[] = [];
        for (let at = 0; at < own.length; at++) {
          if (drop.has(offset + at)) continue;
          kept += own[at] ?? "";
          keptOrigins.push(origins[index]?.[at] ?? 0);
        }
        offset += own.length;
        nextTexts.push(kept);
        nextOrigins.push(keptOrigins);
      });
      texts = nextTexts;
      origins = nextOrigins;
      changed = true;
    }
  }
  return groups.map((group, index) => ({
    ...group,
    text: texts[index] ?? group.text,
    origins: origins[index] ?? group.origins,
  }));
}

/**
 * The operands a redaction empties that no edit rewrote, as groups.
 *
 * One per stretch of consecutive operands of an instruction that one
 * occurrence spans, so the kerning between them goes with the text it spaced;
 * and one per operand however many occurrences are in it. Two redactions in
 * one operand used to be two groups over it, each with only its own words
 * taken out, and the second written back over the first — which put the first
 * redaction's words back.
 */
export function redactionGroups(
  scanned: Scan,
  cuts: readonly Match[],
  rewritten: ReadonlySet<TextSlot>,
  redacted: (position: number) => boolean,
  targetsFor: (group: MutationGroup) => readonly string[]
): MutationGroup[] {
  const { slots } = scanned;
  const hit = new Set<number>();
  /** Slot indices whose group runs on into the next slot's. */
  const joined = new Set<number>();
  for (const cut of cuts) {
    const touched = slots.flatMap((slot, index) =>
      slot.textStart < cut.end && slot.textEnd > cut.start ? [index] : []
    );
    touched.forEach((index, k) => {
      const slot = slots[index];
      if (!slot || rewritten.has(slot)) return;
      hit.add(index);
      const next = slots[index + 1];
      if (
        touched[k + 1] === index + 1 &&
        next &&
        !rewritten.has(next) &&
        next.streamId === slot.streamId &&
        next.instructionIndex === slot.instructionIndex
      ) {
        joined.add(index);
      }
    });
  }

  const groups: MutationGroup[] = [];
  let run: TextSlot[] = [];
  const flush = () => {
    const first = run[0];
    if (first) {
      const group: MutationGroup = {
        streamId: first.streamId,
        instructionIndex: first.instructionIndex,
        slots: run,
        text: run.map((slot) => slot.text).join(""),
        edit: -1,
        origins: run.flatMap((slot) => positions(slot.textStart, slot.textEnd)),
      };
      groups.push(withoutRedacted(group, redacted, targetsFor(group)));
    }
    run = [];
  };
  for (const index of [...hit].sort((a, b) => a - b)) {
    const slot = slots[index];
    if (slot) run.push(slot);
    if (!joined.has(index)) flush();
  }
  flush();
  return groups;
}

/**
 * Where a slot's text stands on the page — its baseline and its height, in
 * user space, once for every place it is drawn (a form drawn as a header and
 * again as a footer has two) — or null when that cannot be said of all of it.
 *
 * Only text running level along the page has one baseline: turned, mirrored
 * or vertical text moves across lines as it goes (a slant keeps a line level,
 * so slanted text is placed). Measured by where its operator starts, such
 * text was on the marked line or off it by accident — a turned line's second
 * operator started half a line higher, so the marked word in it stayed in the
 * file, and the proof, checking the same way, passed it.
 */
export function placeOf(
  slot: TextSlot,
  font: FontEncoding | undefined
): { baseline: number; size: number }[] | null {
  if (!slot.placed || font?.vertical) return null;
  /*
   * From glyph space: the size, the horizontal scaling and the rise come
   * first, as a reader applies them — a negative size under a mirrored
   * matrix draws upright, and must count as upright, as pdf.js counts it.
   */
  const glyphs: Matrix = [
    slot.fontSize * slot.horizontalScale,
    0,
    0,
    slot.fontSize,
    0,
    slot.rise,
  ];
  const local = multiply(multiply(glyphs, slot.tlm), slot.ctm);
  const places: { baseline: number; size: number }[] = [];
  for (const base of slot.bases ?? [IDENTITY]) {
    const m = multiply(local, base);
    // Level: along the page and the right way up. A slant keeps the line
    // level, so the skew term is free.
    if (!(m[0] > 0 && m[3] > 0 && Math.abs(m[1]) <= m[0] * 0.01)) return null;
    places.push({ baseline: m[5], size: m[3] });
  }
  return places;
}

/**
 * The occurrences of a redacted string that the redaction is about: those on
 * the line it marks (`onMarkedLine`, the rule the proof and the page's marks
 * use too), and every one that cannot be placed.
 *
 * Every occurrence on the page used to go, the string matched anywhere — so
 * redacting one "kafo" took the word out of three other lines as well, and out
 * of the middle of "kafoan", with a black mark over none of them. Now the mark
 * says where. An occurrence spanning several operators must have all of them
 * on the line; text drawn in several places (a form) is on it when any of its
 * places is. One that cannot be placed — turned, mirrored or vertical text —
 * could be anywhere, the marked line included, so it goes; that is
 * over-redaction, which is safe, where missing it is a leak. And when
 * nothing at all lies on the line, every occurrence goes, as before, because
 * a redaction that removed nothing must never ship.
 */
export function occurrencesIn(
  scanned: Scan,
  target: string,
  region: Rect,
  fontOf: (slot: TextSlot) => FontEncoding | undefined,
  turned = false
): Match[] {
  const all = findAll(scanned.pageText, target);
  const chosen = all.filter((match) => {
    const touched = scanned.slots.filter(
      (slot) => slot.textStart < match.end && slot.textEnd > match.start
    );
    if (touched.length === 0) return true;
    // Anywhere, or on the marked line at one of its places: it goes.
    return touched.every((slot) => {
      const places = placeOf(slot, fontOf(slot));
      // A turned redaction's tall box says nothing about level lines.
      return (
        places === null ||
        (!turned &&
          places.some((place) => onMarkedLine(place.baseline, place.size, region)))
      );
    });
  });
  // A turned mark that finds no turned text takes nothing rather than every
  // level copy on the page; the redaction then fails, and nothing ships.
  return chosen.length > 0 ? chosen : turned ? [] : all;
}

/** A PDF text string: UTF-16BE or UTF-8 behind their marks, else one byte a character. */
function textString(bytes: Uint8Array): string {
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    let text = "";
    for (let at = 2; at + 1 < bytes.length; at += 2)
      text += String.fromCharCode(((bytes[at] ?? 0) << 8) | (bytes[at + 1] ?? 0));
    return text;
  }
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
    return new TextDecoder().decode(bytes.subarray(3));
  return latin1Of(bytes);
}

/** The marked-content entries that say words: what a reader extracts instead. */
const SPOKEN = ["ActualText", "Alt", "E"];

/**
 * Where marked content says redacted words again: a tagged page's
 * /ActualText, /Alt or /E, which no reader draws. pdf.js does not read them,
 * so the proof cannot see them — but Acrobat's copy and search do, and
 * selecting the black mark and pasting gave the words back.
 *
 * Two ways in. Any sequence holding a glyph the redaction removed loses its
 * spoken text, whatever it says — a name can be split over two, "John" and
 * "Smith", neither of which says "John Smith". And any, anywhere on the page,
 * that says a redacted string outright. Inline property lists are cut from the
 * stream here; a named one (`/Span /MC0 BDC`) is in the stream's /Properties,
 * and is returned for the caller to clean there.
 */
export function unspoken(
  scanned: Scan,
  targets: readonly string[],
  cuts: readonly Match[]
): { splices: StreamSplice[]; lists: { streamId: string; name: string }[] } {
  const squash = (text: string) => text.replace(/\s+/g, "");
  const wanted = targets.map(squash).filter((target) => target.length > 0);
  // The instructions a cut takes glyphs from, by stream.
  const cutAt = new Map<string, Set<number>>();
  for (const slot of scanned.slots) {
    if (!cuts.some((cut) => slot.textStart < cut.end && slot.textEnd > cut.start))
      continue;
    const here = cutAt.get(slot.streamId) ?? new Set<number>();
    here.add(slot.instructionIndex);
    cutAt.set(slot.streamId, here);
  }
  const splices: StreamSplice[] = [];
  const lists: { streamId: string; name: string }[] = [];
  for (const [streamId, instructions] of scanned.instructions) {
    // Which marked-content sequences hold a removed glyph.
    const cutHere = cutAt.get(streamId);
    const holding = new Set<number>();
    const open: number[] = [];
    instructions.forEach((instruction, index) => {
      if (instruction.operator === "BDC" || instruction.operator === "BMC")
        open.push(index);
      else if (instruction.operator === "EMC") open.pop();
      else if (cutHere?.has(index)) for (const at of open) holding.add(at);
    });
    instructions.forEach((instruction, index) => {
      if (instruction.operator !== "BDC" && instruction.operator !== "DP") return;
      const held = holding.has(index);
      const dict = instruction.operands.find((token) => token.kind === "dict");
      if (!dict) {
        const name = instruction.operands.filter((token) => token.kind === "name")[1]
          ?.name;
        if (held && name) lists.push({ streamId, name: nameKey(name) });
        return;
      }
      const items = dict.items ?? [];
      for (let at = 0; at + 1 < items.length; at += 2) {
        const key = items[at];
        const value = items[at + 1];
        if (key?.kind !== "name" || !value || !SPOKEN.includes(key.name ?? "")) continue;
        const says =
          value.bytes !== undefined &&
          wanted.some((target) =>
            squash(textString(value.bytes ?? new Uint8Array())).includes(target)
          );
        if (!held && !says) continue;
        splices.push({
          streamId,
          start: key.start,
          end: value.end,
          replacement: new Uint8Array(0),
        });
      }
    });
  }
  return { splices, lists };
}

/**
 * A redaction group written back with its words' room kept.
 *
 * The operands are walked as they are: characters that stay keep their bytes,
 * characters that go become a gap exactly as wide as they were, and the
 * kerning between operands stays. So the rest of the line does not move — it
 * used to close up over the gap, sliding the next word under the black mark.
 *
 * Null when the font's widths are not known, and the caller writes the group
 * as before.
 */
export function redactedContent(
  stream: Uint8Array,
  instruction: Instruction,
  group: MutationGroup,
  font: FontEncoding | undefined
): { content: string; gapped: boolean } | null {
  const head = group.slots[0];
  const tail = group.slots[group.slots.length - 1];
  // Vertical text advances down the page: a gap along the line is wrong there.
  if (!font?.advance || !font.codes || font.vertical || !head || !tail) return null;
  const kept = new Set(group.origins);
  const array = instruction.operands.find((token) => token.kind === "array");
  const items: readonly Token[] = array
    ? (array.items ?? []).filter(
        (item) => item.start >= head.token.start && item.end <= tail.token.end
      )
    : [head.token];

  const parts: string[] = [];
  let literal: number[] = [];
  let gap = 0;
  let gapped = false;
  const flushLiteral = () => {
    if (literal.length === 0) return;
    parts.push(latin1Of(encodeLiteralString(Uint8Array.from(literal))));
    literal = [];
  };
  const flushGap = () => {
    if (Math.abs(gap) < 0.0005) return;
    parts.push(fmt(-gap));
    gapped = true;
    gap = 0;
  };

  for (const item of items) {
    if (item.kind === "number") {
      flushLiteral();
      flushGap();
      parts.push(latin1Of(stream.subarray(item.start, item.end)));
      continue;
    }
    const slot = group.slots.find((candidate) => candidate.token === item);
    const bytes = item.bytes;
    if (!slot || !bytes) return null;
    // Spacing is in unscaled text space; a TJ number is thousandths of an em.
    const perEm = (value: number) => (slot.fontSize ? (value * 1000) / slot.fontSize : 0);
    const spacing = perEm(slot.charSpacing);
    const wordSpacing = perEm(slot.wordSpacing);
    let at = slot.textStart;
    for (const code of font.codes(bytes)) {
      const length = code.text.length;
      // A code that stands for no text goes with the characters around it
      // when they go: it is part of the word.
      const removed =
        length > 0
          ? Array.from({ length }, (_, k) => at + k).some(
              (position) => !kept.has(position)
            )
          : (at > slot.textStart && !kept.has(at - 1)) ||
            (at < slot.textEnd && !kept.has(at));
      const glyph = bytes.subarray(code.start, code.end);
      if (removed) {
        flushLiteral();
        // Word spacing applies to a single-byte space, and to nothing else.
        const space = glyph.length === 1 && glyph[0] === 32 ? wordSpacing : 0;
        gap += font.advance(glyph) + spacing + space;
      } else {
        flushGap();
        literal.push(...glyph);
      }
      at += length;
    }
  }
  flushLiteral();
  flushGap();
  return { content: parts.join(" ") || "()", gapped };
}
