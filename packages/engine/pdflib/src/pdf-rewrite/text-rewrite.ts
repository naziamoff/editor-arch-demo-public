import { onMarkedLine, type Rect, type TextLayout, type TextStyle } from "./model";
import { type Splice, type Token, applySplices } from "../pdf-syntax";
import { drawingOrder } from "../text-shaping";
import {
  arrayContent,
  bytesOf,
  drawnOrder,
  fallbackBody,
  latin1Of,
  setInOrder,
} from "./encode";
import { fmt, locate, multiply, numbersOf, overlaps, scan, type Scan } from "./scan";
import {
  occurrencesIn,
  placeOf,
  positions,
  redactedContent,
  redactionGroups,
  unspoken,
  withoutAdded,
  withoutRedacted,
} from "./redact";
import { restyleSlots, styleOperators, textUnits, toTextSpace } from "./style";
import { emitStyledInstruction, planStyled, rebuildInstruction } from "./styled";
import {
  type AppliedEdit,
  type Match,
  type MutationGroup,
  type RewriteFailure,
  type RewriteInput,
  type RewriteOutcome,
  type StreamSplice,
  type TextSlot,
} from "./types";

export {
  type AppliedEdit,
  type RewriteFailure,
  type RewriteInput,
  type RewriteOutcome,
  type RewriteStream,
} from "./types";

/**
 * The `TextEdited` path: rewrite only the text-showing operators of edited
 * runs and leave every other operator byte-identical.
 *
 * Splicing happens at the level of the *operands a change covers*, not whole
 * instructions. The operands a replacement touches inside a `TJ` array become
 * one string; every kerning number outside them is untouched, and a page with
 * fifty runs of which one changed differs from the original in exactly one
 * span of bytes. Only when the document's font cannot show the new text is an
 * instruction rebuilt — and then the operands nobody edited are carried over
 * byte for byte, kerning and all, as their own `TJ`.
 *
 * A page is more than one stream. Word, LibreOffice and every AcroForm
 * appearance put text inside Form XObjects, so the caller supplies the page's
 * own content *and* every form reachable from it. Looking only at the page
 * stream would make a redaction silently do nothing on a large share of real
 * documents — which is the worst possible failure for this feature.
 */

/**
 * Phase one: what each operand the match touches should now say.
 *
 * Nothing is encoded here. The operands a match covers are gathered into
 * groups — one per instruction they fall in — each carrying the text the
 * group should show: the untouched head of its first operand, the
 * replacement, the untouched tail of its last. *How* that is written back is
 * decided in the second phase, once every change to an instruction is known.
 * Deciding it per edit is how two edits on one kerned line used to collide:
 * the first rewrote the whole instruction for a fallback face and the second
 * then spliced an operand inside the range the first had already replaced.
 */
function replaceSpan(
  scanned: Scan,
  start: number,
  end: number,
  replacement: string,
  edit: number,
  layout?: TextLayout
): MutationGroup[] | RewriteFailure {
  const affected = scanned.slots.filter((s) => s.textStart < end && s.textEnd > start);
  if (affected.length === 0) return { code: "no-text-operand", reason: "no text operand covers the match" };

  const groups: MutationGroup[] = [];
  for (const [index, slot] of affected.entries()) {
    const from = Math.max(start, slot.textStart) - slot.textStart;
    const to = Math.min(end, slot.textEnd) - slot.textStart;
    const inserted = index === 0 ? replacement : "";
    const next = slot.text.slice(0, from) + inserted + slot.text.slice(to);
    const origins = [
      ...positions(slot.textStart, slot.textStart + from),
      ...Array.from({ length: inserted.length }, (_, at) => -1 - at),
      ...positions(slot.textStart + to, slot.textEnd),
    ];

    const last = groups[groups.length - 1];
    if (
      last &&
      last.streamId === slot.streamId &&
      last.instructionIndex === slot.instructionIndex
    ) {
      groups[groups.length - 1] = {
        ...last,
        slots: [...last.slots, slot],
        text: last.text + next,
        origins: [...last.origins, ...origins],
      };
    } else {
      groups.push({
        streamId: slot.streamId,
        instructionIndex: slot.instructionIndex,
        slots: [slot],
        text: next,
        edit,
        ...(layout ? { layout } : {}),
        origins,
      });
    }
  }
  return groups;
}

/**
 * The style the lines an edit added are set in: its run's, less the shift
 * that places its line, which their starting point takes instead
 * (`appendedShift`).
 */
function appendedStyle(input: RewriteInput, group: MutationGroup): TextStyle | null {
  const runId = input.edits[group.edit]?.runId;
  const entry = runId ? input.styles?.find((style) => style.runId === runId) : undefined;
  if (!entry) return null;
  const { offsetX: _x, offsetY: _y, ...rest } = entry.style;
  return Object.keys(rest).length > 0 ? rest : null;
}

/**
 * Where the lines an edit added start, relative to the line they continue:
 * shifted as that line is, in text space. A paragraph moved down the page —
 * or indented — took its first lines with it and left the ones a re-flow
 * added where the paragraph used to be.
 */
function appendedShift(
  input: RewriteInput,
  group: MutationGroup,
  anchor: TextSlot
): { x: number; y: number } {
  const runId = input.edits[group.edit]?.runId;
  const style = runId
    ? input.styles?.find((entry) => entry.runId === runId)?.style
    : undefined;
  return toTextSpace(textUnits(anchor).linear, style?.offsetX ?? 0, style?.offsetY ?? 0);
}

/**
 * Phase two: writing every change to one instruction back into the stream.
 *
 * When the document's own font can encode all of them, each group becomes a
 * single string over the operands it covered. The kerning numbers *between*
 * those operands go with the words they spaced — they were justification
 * for text that no longer exists, and left in place they piled up as a blank
 * gap after the replacement. The numbers outside the group stay.
 *
 * When a fallback face is needed, `Tf` cannot go inside a `TJ` array, so the
 * instruction is rebuilt as a sequence: the operands nobody touched, carried
 * over byte for byte as their own `TJ`s with their kerning intact, and each
 * changed group as `Tj`s that switch face only for the characters the font
 * lacks. One word changed in a kerned line therefore keeps every other word
 * exactly as it was — which is what used to be refused, on the grounds that a
 * whole-instruction switch would have restyled them.
 */
function emitInstruction(
  scanned: Scan,
  input: RewriteInput,
  groups: readonly MutationGroup[]
): { splices: StreamSplice[]; fallbackEdits: number[] } | RewriteFailure {
  const first = groups[0];
  const anchor = first?.slots[0];
  if (!first || !anchor) return { splices: [], fallbackEdits: [] };
  const stream = input.streams.find((s) => s.id === first.streamId);
  const instructions = scanned.instructions.get(first.streamId);
  const instruction = instructions?.[first.instructionIndex];
  if (!stream || !instructions || !instruction) {
    return { code: "internal", reason: "internal: instruction index out of range" };
  }
  const own = stream.fonts.get(anchor.fontName);
  // Only text written in the order it is typed goes in place; the rest is set
  // piece by piece, in the order it is drawn (`fallbackBody`).
  const encode = (text: string): Uint8Array | null =>
    own?.complete && setInOrder(text) ? own.encode(text) : null;

  // The first line of each group replaces what the group covered; any further
  // lines are new, and follow the instruction's own line downward.
  const firstLineOf = (group: MutationGroup): string => group.text.split("\n")[0] ?? "";
  const extraLinesOf = (group: MutationGroup): string[] =>
    group.text.split("\n").slice(1);
  const adjustOf = (group: MutationGroup, index: number): number =>
    group.layout?.spaceAdjustEm[index] ?? 0;

  const fallbackEdits: number[] = [];
  const noGlyph: RewriteFailure = {
    code: "no-glyph",
    reason: "replacement text has no glyph in the original or the fallback font",
    detail: `font ${anchor.fontName}`,
    fontName: anchor.fontName,
  };
  const splices: StreamSplice[] = [];

  /*
   * New lines go in a text object of their own, after the one this line is
   * in. Inside the original object a `Td` would move every later line of
   * that object along with them; a fresh `BT` disturbs nothing. Its matrix is
   * the original line's, stepped down by the pitch in text space — which is
   * the pitch in points divided by the matrix's own scale, and the same
   * whether the producer flipped its y axis or not.
   *
   * It is set in the run's own style, because nothing else gives it one: the
   * bracket that sets the first line's colour and size is around the first
   * line only, and the lines a re-flow added came out in whatever the text
   * object had left in force — black, at the old size, stepped down by the
   * old size's pitch. `q`/`Q`, allowed outside a text object, put back
   * everything it set.
   */
  const appended: string[] = [];
  let appendedNeedsFallback = false;
  for (const group of groups) {
    const extra = extraLinesOf(group);
    if (extra.length === 0) continue;
    const style = appendedStyle(input, group);
    const operators = style
      ? styleOperators(anchor, style, input.resolveFont, "TJ")
      : null;
    const sized = style?.size ? style.size / textUnits(anchor).y : undefined;
    const step = (group.layout?.leadingEm ?? 1.2) * (sized ?? (anchor.fontSize || 1));
    const shift = appendedShift(input, group, anchor);
    const start = multiply([1, 0, 0, 1, shift.x, shift.y - step], anchor.tlm);
    const lines: string[] = [];
    for (const [index, text] of extra.entries()) {
      const adjust = adjustOf(group, index + 1);
      const content = arrayContent(encode, text, adjust);
      let body: string;
      if (content !== null) {
        body = `[${content}] TJ`;
      } else {
        const fallback = fallbackBody(anchor, text, input, own, adjust, sized);
        if (!fallback) return noGlyph;
        body = fallback;
        appendedNeedsFallback = true;
      }
      lines.push(index === 0 ? body : `0 ${fmt(-step)} Td ${body}`);
    }
    const size = anchor.fontSize || 1;
    const set = operators ? `${operators.splice.before} ` : "";
    appended.push(
      `q BT /${anchor.fontName} ${fmt(size)} Tf ${start.map(fmt).join(" ")} Tm ${set}${lines.join(" ")} ET Q`
    );
    if (appendedNeedsFallback) fallbackEdits.push(group.edit);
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

  /*
   * The replaced text itself. When the document's own font can encode every
   * group, each becomes one string over the operands it covered — with the
   * word-gap adjustment written between the words when the line is being
   * re-justified — and the kerning numbers outside the groups stay. A plain
   * `Tj` has no array to hold adjustments, so with any it is rebuilt as a
   * `TJ`; otherwise the operand is spliced in place.
   */
  /*
   * A group that only takes words out is rebuilt around the gap they leave
   * (`redactedContent`), so the rest of the line stays where it was; one the
   * font cannot measure is written as before.
   */
  const rebuilt = groups.map((group) =>
    group.edit < 0 ? redactedContent(stream.content, instruction, group, own) : null
  );
  const contents = groups.map(
    (group, index) =>
      rebuilt[index]?.content ??
      arrayContent(encode, firstLineOf(group), adjustOf(group, 0))
  );
  if (contents.every((content) => content !== null)) {
    const justifying =
      groups.some((group) => adjustOf(group, 0) !== 0) ||
      rebuilt.some((result) => result?.gapped === true);
    if (instruction.operator === "TJ" || !justifying) {
      groups.forEach((group, index) => {
        const head = group.slots[0] ?? anchor;
        const tail = group.slots[group.slots.length - 1] ?? head;
        splices.push({
          streamId: group.streamId,
          start: head.token.start,
          end: tail.token.end,
          replacement: bytesOf(contents[index] ?? "()"),
        });
      });
      return { splices, fallbackEdits };
    }
    if (instruction.operator === "Tj") {
      splices.push({
        streamId: first.streamId,
        start: instruction.start,
        end: instruction.end,
        replacement: bytesOf(`[${contents[0] ?? "()"}] TJ`),
      });
      return { splices, fallbackEdits };
    }
    /*
     * `'` is a move to the next line and a show; `"` sets word and character
     * spacing first. Written out as exactly that, the show can be a `TJ` that
     * keeps a redacted word's room — these used to refuse, and a redaction in
     * a line drawn with one of them could not be exported at all.
     */
    if (instruction.operator === "'" || instruction.operator === '"') {
      const [aw = 0, ac = 0] = numbersOf(instruction);
      const spacing = instruction.operator === '"' ? `${fmt(aw)} Tw ${fmt(ac)} Tc ` : "";
      splices.push({
        streamId: first.streamId,
        start: instruction.start,
        end: instruction.end,
        replacement: bytesOf(`${spacing}T* [${contents[0] ?? "()"}] TJ`),
      });
      return { splices, fallbackEdits };
    }
  }

  const needy = groups.filter((_, index) => contents[index] === null).map((g) => g.edit);
  fallbackEdits.push(...needy);
  const whole = (body: string) => {
    splices.push({
      streamId: first.streamId,
      start: instruction.start,
      end: instruction.end,
      replacement: bytesOf(body),
    });
    return { splices, fallbackEdits };
  };

  if (instruction.operator === "Tj") {
    const body = fallbackBody(anchor, firstLineOf(first), input, own, adjustOf(first, 0));
    return body ? whole(body) : noGlyph;
  }
  if (instruction.operator !== "TJ") {
    // `'` and `"` move to the next line as part of showing text; rebuilding
    // them would have to reproduce that too. Rare enough to refuse honestly.
    return {
      code: "fallback-in-quote-operator",
      reason: "fallback font needed inside a quote text operator",
      detail: `font ${anchor.fontName}`,
      fontName: anchor.fontName,
    };
  }

  // A `TJ` rebuilt as chunks: the operands nobody touched carried over byte
  // for byte, kerning and all, and each changed group as its own text.
  const items = instruction.operands.find((t) => t.kind === "array")?.items ?? [];
  const chunks: string[] = [];
  let raw: Token[] = [];
  const flush = () => {
    const head = raw[0];
    const tail = raw[raw.length - 1];
    if (head && tail) {
      chunks.push(`[${latin1Of(stream.content.subarray(head.start, tail.end))}] TJ`);
    }
    raw = [];
  };
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item) continue;
    const group = groups.find((g) => g.slots[0]?.token === item);
    if (!group) {
      raw.push(item);
      continue;
    }
    flush();
    const body = fallbackBody(anchor, firstLineOf(group), input, own, adjustOf(group, 0));
    if (!body) return noGlyph;
    chunks.push(body);
    const last = group.slots[group.slots.length - 1]?.token;
    while (i < items.length && items[i] !== last) i++;
  }
  flush();
  return whole(chunks.join(" "));
}

/**
 * Rewrites one page's text-showing operators for its edits, style changes
 * and redactions, and returns new bytes for only the streams that changed.
 * Synchronous, bytes in and bytes out: it reads and writes no PDF objects.
 * It refuses the whole page (`RewriteFailure`) rather than apply part of it.
 */
export function rewriteContent(given: RewriteInput): RewriteOutcome {
  // The fallback faces actually written, so the caller embeds those and no others.
  const fallbacksUsed = new Set<string>();
  const input: RewriteInput = {
    ...given,
    fallbackFor: (fontName) => {
      const name = given.fallbackFor?.(fontName) ?? given.fallbackFontName;
      fallbacksUsed.add(name);
      return name;
    },
  };
  const scanned = scan(input.streams);
  const fontOf = (slot: TextSlot) =>
    input.streams.find((stream) => stream.id === slot.streamId)?.fonts.get(slot.fontName);
  const splices: StreamSplice[] = [];
  const edited: MutationGroup[] = [];
  const applied: AppliedEdit[] = [];
  const removedImages = new Map<string, { streamId: string; name: string }>();
  // Forms are drawn with `Do` as well; their contents are rewritten in their
  // own right, and a form's place is not the unit square an image fills.
  const formIds = new Set(
    input.streams.flatMap((stream) => [stream.id, ...(stream.aliases ?? [])])
  );
  // A form with no resources of its own names things in its parent's.
  const inheriting = new Set(input.streams.filter((s) => s.inherits).map((s) => s.id));
  const scopeOf = (id: string): string =>
    inheriting.has(id) && id.includes("/")
      ? scopeOf(id.slice(0, id.lastIndexOf("/")))
      : id;

  const ordinalHint = (runId: string): number => {
    const m = /^r\d+:(\d+)$/.exec(runId);
    return m?.[1] ? Number(m[1]) : 0;
  };

  for (const [index, edit] of input.edits.entries()) {
    /*
     * A right-to-left line is drawn from its end: its glyphs are in the file
     * in the order they appear, left to right, while the reader reports it in
     * reading order. So is an Indic line, whose pre-posed vowel signs and
     * rephs are drawn where they appear, not where they are read. Looked for
     * as read, such a line is not found; looked for as drawn, it is.
     */
    const match =
      locate(scanned, edit.before, ordinalHint(edit.runId)) ??
      (setInOrder(edit.before)
        ? null
        : locate(
            scanned,
            drawingOrder(drawnOrder(edit.before)),
            ordinalHint(edit.runId)
          ));
    if (!match) {
      return {
        ok: false,
        failure: {
          code: "text-not-found",
          reason: "the text to replace is not present in the content stream",
          detail: JSON.stringify(edit.before.slice(0, 40)),
        },
      };
    }
    const result = replaceSpan(
      scanned,
      match.start,
      match.end,
      edit.after,
      index,
      edit.layout
    );
    if ("reason" in result) return { ok: false, failure: result };
    edited.push(...result);
    applied.push({
      before: edit.before,
      after: edit.after,
      fontName:
        scanned.slots.find((s) => s.textStart <= match.start && s.textEnd > match.start)
          ?.fontName ?? "",
      // Settled below, once the instruction has been written back.
      usedFallbackFont: false,
    });
  }

  // True redaction: the target text operators are removed from the stream, not
  // covered over. See docs/fidelity-states.md — a rectangle is not redaction.
  // Gathered here as stretches of the page text, and taken out below, once it
  // is known which of them an edit is rewriting anyway.
  const cuts: Match[] = [];
  /** Each redaction's strings, the page text it takes, and where it marks. */
  const marks: { targets: string[]; cuts: Match[]; region: Rect; turned: boolean }[] = [];
  for (const redaction of input.redactions) {
    const mark = {
      targets: [] as string[],
      cuts: [] as Match[],
      region: redaction.region,
      turned: redaction.turned === true,
    };
    marks.push(mark);
    for (const target of redaction.targetText) {
      if (target.length === 0) continue;
      // Every occurrence on the line it marks (`occurrencesIn`): a redaction
      // that removed one of two copies side by side is not a redaction, and
      // one that removed the word from other lines, unmarked, is not one
      // either.
      const matches = occurrencesIn(
        scanned,
        target,
        redaction.region,
        fontOf,
        redaction.turned === true
      );
      cuts.push(...matches);
      mark.cuts.push(...matches);
      mark.targets.push(target);
      const found = matches.length;

      // A redaction that removed nothing must never ship. Reporting success
      // here would hand the user a file they believe is redacted and is not,
      // which docs/fidelity-states.md calls a legal defect rather than a bug.
      if (found === 0) {
        return {
          ok: false,
          failure: {
            code: "redaction-target-not-found",
            reason: "redaction target was not found in any content stream",
            detail: JSON.stringify(target.slice(0, 40)),
          },
        };
      }
    }

    // Any image covering the region goes too: a scan of the same words is the
    // same disclosure.
    for (const image of scanned.images) {
      if (formIds.has(`${scopeOf(image.streamId)}/${image.name}`)) continue;
      if (!overlaps(image.rect, redaction.region)) continue;
      removedImages.set(`${image.streamId}\n${image.name}`, {
        streamId: image.streamId,
        name: image.name,
      });
      splices.push({
        streamId: image.streamId,
        start: image.instruction.start,
        end: image.instruction.end,
        replacement: new Uint8Array(0),
      });
    }
  }

  /*
   * A later edit that covers an earlier one replaces it.
   *
   * Editing a line twice puts two edits in the log for it: the first over
   * the words it changed, the second — diffed against what the page then
   * showed — over the union of that and its own change. Both name the file's
   * original text, so both find their operands; the second's range contains
   * the first's, and it is the one the user meant. Written back together they
   * would overlap and the whole export would refuse, so the contained one is
   * dropped here. Identical ranges are settled the same way, later first.
   *
   * Edits only. A redaction is never replaced by anything: it used to be, by
   * any edit whose operands covered it, and the edit's copy of the line — the
   * redacted words included — was written in its place.
   */
  const superseded = new Set<MutationGroup>();
  for (const group of edited) {
    const start = group.slots[0]?.token.start ?? 0;
    const end = group.slots[group.slots.length - 1]?.token.end ?? 0;
    for (const other of edited) {
      if (other === group || other.edit <= group.edit) continue;
      if (other.streamId !== group.streamId) continue;
      if (other.instructionIndex !== group.instructionIndex) continue;
      const otherStart = other.slots[0]?.token.start ?? 0;
      const otherEnd = other.slots[other.slots.length - 1]?.token.end ?? 0;
      if (otherStart <= start && otherEnd >= end) superseded.add(group);
    }
  }

  /*
   * Every change to the text, redactions applied.
   *
   * An operand an edit rewrites is written from the edit's group, with the
   * redacted characters taken out of it there; the operands a redaction
   * empties that nothing else touches get groups of their own. Either way
   * each operand is written by exactly one group, so no change can be written
   * back over another.
   */
  // Marked content that says the redacted words again goes too (`unspoken`).
  const spoken = unspoken(
    scanned,
    marks.flatMap((mark) => mark.targets),
    cuts
  );
  splices.push(...spoken.splices);
  const redacted = (position: number): boolean =>
    cuts.some((cut) => cut.start <= position && position < cut.end);
  /*
   * The redacted strings to keep out of a group's text: those of the
   * redactions it is about — whose cuts touch its operands, or whose marked
   * line it is on — and all of them when it cannot be placed. Every redacted
   * string used to be kept out of every group on the page, so an edit to
   * another line lost the name wherever that line said it, with no mark, and
   * one redaction's word came out of another's line.
   */
  const targetsFor = (group: MutationGroup): { own: string[]; added: string[] } => {
    const from = group.slots[0]?.textStart ?? 0;
    const to = group.slots[group.slots.length - 1]?.textEnd ?? 0;
    const places = group.slots.map((slot) => placeOf(slot, fontOf(slot)));
    const about = (mark: (typeof marks)[number]) =>
      mark.cuts.some((cut) => cut.start < to && cut.end > from) ||
      places.some(
        (each) =>
          each === null ||
          (!mark.turned &&
            each.some((place) => onMarkedLine(place.baseline, place.size, mark.region)))
      );
    return {
      own: marks.filter(about).flatMap((mark) => mark.targets),
      // Every other line's: kept out only where an edit would add a copy.
      added: marks.filter((mark) => !about(mark)).flatMap((mark) => mark.targets),
    };
  };
  const trimmed = edited
    .filter((group) => !superseded.has(group))
    .map((group) => {
      const { own } = targetsFor(group);
      return own.length > 0 ? withoutRedacted(group, redacted, own) : group;
    });
  // Then, edit by edit, any copy it added of a string redacted elsewhere.
  const byEdit = new Map<number, MutationGroup[]>();
  for (const group of trimmed)
    byEdit.set(group.edit, [...(byEdit.get(group.edit) ?? []), group]);
  const kept = [...byEdit.values()].flatMap((groups) => {
    const about = new Set(groups.flatMap((group) => targetsFor(group).own));
    const added = [...new Set(groups.flatMap((group) => targetsFor(group).added))].filter(
      (target) => !about.has(target)
    );
    return withoutAdded(groups, added);
  });
  const groups = [
    ...kept,
    ...redactionGroups(
      scanned,
      cuts,
      new Set(kept.flatMap((group) => group.slots)),
      redacted,
      (group) => targetsFor(group).own
    ),
  ];

  /*
   * Styles, once every change to the text is known.
   *
   * Most bracket whole instructions with zero-width splices at each end, while
   * a re-wording splices the operands *inside* one; both can touch the same
   * instruction, because a bracket that contains a replacement is not an
   * overlap but nesting — and the brackets are pushed before any replacement
   * is, so the sort `applySplices` does keeps them outside it.
   *
   * An instruction styled only in part, or in a face that spells its
   * characters differently, is rebuilt instead (`styled.ts`), and its bracket
   * is left out: every stretch of the rebuild carries its complete style.
   */
  const plan = planStyled(scanned, input, groups, ordinalHint);
  const restyled = restyleSlots(
    scanned,
    input.styles ?? [],
    input.resolveFont,
    ordinalHint,
    plan.keys
  );
  splices.push(...restyled.splices);
  const stylesUnresolved = [...restyled.unresolved, ...plan.unresolved];
  const ownersOf = (key: string): string[] => [...(plan.owners.get(key) ?? [])];

  // Every change to an instruction is written back together.
  const byInstruction = new Map<string, MutationGroup[]>();
  for (const group of groups) {
    const key = `${group.streamId}#${group.instructionIndex}`;
    byInstruction.set(key, [...(byInstruction.get(key) ?? []), group]);
  }
  // Instructions styled in part that nobody re-worded.
  for (const key of plan.keys) {
    if (byInstruction.has(key)) continue;
    const cut = key.lastIndexOf("#");
    const rebuilt = rebuildInstruction(
      scanned,
      input,
      key.slice(0, cut),
      Number(key.slice(cut + 1)),
      plan
    );
    if (!rebuilt) {
      stylesUnresolved.push(...ownersOf(key));
      continue;
    }
    splices.push(rebuilt.splice);
    if (rebuilt.faceDropped) stylesUnresolved.push(...ownersOf(key));
  }

  const fallbackEdits = new Set<number>();
  for (const [key, list] of byInstruction) {
    list.sort((a, b) => (a.slots[0]?.token.start ?? 0) - (b.slots[0]?.token.start ?? 0));
    /*
     * Two edits over some of the same operands, neither containing the
     * other: there is no one text to write. Refused here, for both emitters —
     * a splice would be refused for the overlap later, but the styled rebuild
     * walks the operands and would have written only the first.
     */
    for (let at = 1; at < list.length; at++) {
      const previous = list[at - 1];
      const start = list[at]?.slots[0]?.token.start ?? 0;
      const end = previous?.slots[previous.slots.length - 1]?.token.end ?? 0;
      if (start < end) {
        return {
          ok: false,
          failure: { code: "edits-overlap", reason: "edits overlap in the content stream", detail: key },
        };
      }
    }
    const styled = plan.keys.has(key)
      ? emitStyledInstruction(scanned, input, list, plan)
      : null;
    if (styled && "reason" in styled) return { ok: false, failure: styled };
    if (plan.keys.has(key) && !styled) stylesUnresolved.push(...ownersOf(key));
    if (styled?.faceDropped) stylesUnresolved.push(...ownersOf(key));
    const result = styled ?? emitInstruction(scanned, input, list);
    if ("reason" in result) return { ok: false, failure: result };
    splices.push(...result.splices);
    for (const edit of result.fallbackEdits) fallbackEdits.add(edit);
  }
  const fallbackFontsUsed =
    fallbackEdits.size === 0
      ? []
      : fallbacksUsed.size > 0
        ? [...fallbacksUsed]
        : [input.fallbackFontName];

  const byStream = new Map<string, StreamSplice[]>();
  for (const splice of splices) {
    const list = byStream.get(splice.streamId) ?? [];
    list.push(splice);
    byStream.set(splice.streamId, list);
  }

  const out = new Map<string, Uint8Array>();
  for (const [streamId, list] of byStream) {
    const stream = input.streams.find((s) => s.id === streamId);
    if (!stream) continue;
    try {
      out.set(streamId, applySplices(stream.content, dedupeSplices(list)));
    } catch (err) {
      return {
        ok: false,
        failure: {
          code: "edits-overlap",
          reason: "edits overlap in the content stream",
          detail: String((err as Error)?.message ?? err),
        },
      };
    }
  }

  return {
    ok: true,
    streams: out,
    applied: applied.map((edit, index) => ({
      ...edit,
      usedFallbackFont: fallbackEdits.has(index),
    })),
    fallbackFontsUsed,
    removedImages: [...removedImages.values()],
    markedLists: spoken.lists,
    stylesUnresolved: [...new Set(stylesUnresolved)],
  };
}

/**
 * Two splices over exactly the same bytes: the later wins. Every operand is
 * written by one group, so text changes never meet here; overlapping spans
 * that are not identical are a genuine conflict and applySplices rejects them.
 */
function dedupeSplices(splices: readonly Splice[]): Splice[] {
  const byStart = new Map<string, Splice>();
  for (const splice of splices) byStart.set(`${splice.start}:${splice.end}`, splice);
  return [...byStart.values()];
}

export const __testing = { scan, locate };
