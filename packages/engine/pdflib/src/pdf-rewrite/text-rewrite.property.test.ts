import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { TextRunId } from "./model";
import { type FontEncoding, latin1, latin1Bytes, showTextBytes, TEXT_SHOWING, tokenise } from "../pdf-syntax";
import { rewriteContent } from "./text-rewrite";

/**
 * Editing a line of an existing PDF rewrites only the operators that show it: the rest of the page stays byte for
 * byte. These properties hold that for random pages of kerned lines, whichever line is edited and whether or not the
 * document's font can show the new text (letters it lacks go to the fallback face).
 */

// The document's font can show these (the words' letters and the markers' x and j) and nothing else; "k" and "z" only
// the fallback can.
const FONT_ALPHABET = "abcdefghijx ";
const FALLBACK = "Fb";

/** A one-byte font that shows exactly the characters given. */
function fontOf(name: string, alphabet: string): FontEncoding {
  const codeSet = new Set([...alphabet].map((character) => character.charCodeAt(0)));

  return {
    resourceName: name,
    bytesPerCode: 1,
    composite: true,
    complete: true,
    source: "to-unicode",
    decode: (bytes) => Array.from(bytes, (byte) => (codeSet.has(byte) ? String.fromCharCode(byte) : "")).join(""),
    encode: (text) => ([...text].every((character) => codeSet.has(character.charCodeAt(0))) ? latin1Bytes(text) : null),
  };
}

const wordArb = fc.stringMatching(/^[a-i]{1,6}$/);

/**
 * One line of the page: a marker word no other line contains ("xjx", "xjjx"…, so its text is found only here) and a
 * few words, written as a `TJ` array cut at random points with kerning between the pieces, or as one `Tj`.
 */
function lineArb(index: number) {
  const marker = `x${"j".repeat(index + 1)}x`;

  return fc
    .record({ wordList: fc.array(wordArb, { minLength: 1, maxLength: 4 }), cutList: fc.uniqueArray(fc.nat(), { maxLength: 4 }), kerningList: fc.array(fc.integer({ min: -300, max: 300 }), { minLength: 4, maxLength: 4 }), plain: fc.boolean() })
    .map(({ wordList, cutList, kerningList, plain }) => {
      const text = [marker, ...wordList].join(" ");

      if (plain) return { text, wordList, kerningAfterList: (_from: number): number[] => [], content: `BT /F3 12 Tf (${text}) Tj ET` };

      const cutIndexList = [...new Set(cutList.map((cut) => 1 + (cut % (text.length - 1))))].sort((a, b) => a - b);
      const pieceList = [0, ...cutIndexList].map((start, i) => text.slice(start, cutIndexList[i] ?? text.length));
      const array = pieceList.map((piece, i) => (i === 0 ? `(${piece})` : `${kerningList[i - 1] ?? 0}(${piece})`)).join("");

      /** The kerning numbers that stand at or after character `from` of the line, in order. */
      const kerningAfterList = (from: number) => cutIndexList.flatMap((cut, i) => (cut >= from ? [kerningList[i] ?? 0] : []));

      return { text, wordList, kerningAfterList, content: `BT /F3 12 Tf [${array}] TJ ET` };
    });
}

/**
 * A page of up to five lines, the line edited, the text the edit finds (the whole line, or its marker and first few
 * words, so the rest of the line is left to the rewriter to carry over) and what it becomes: one word replaced, now
 * and then with letters the font lacks.
 */
const pageArb = fc
  .integer({ min: 1, max: 5 })
  .chain((lineCount) => fc.tuple(...Array.from({ length: lineCount }, (_, index) => lineArb(index))))
  .chain((lineList) =>
    fc.record({
      lineList: fc.constant(lineList),
      editedIndex: fc.nat({ max: lineList.length - 1 }),
      wordCount: fc.nat(),
      wordIndex: fc.nat(),
      newWord: fc.oneof(wordArb, fc.stringMatching(/^[a-ikz]{1,6}$/)),
    }),
  )
  .map(({ lineList, editedIndex, wordCount, wordIndex, newWord }) => {
    const edited = lineList[editedIndex];

    if (edited === undefined) throw new Error("no line to edit");

    const [marker = "", ...wordList] = edited.text.split(" ");
    const foundCount = 1 + (wordCount % wordList.length);
    const replaced = wordIndex % foundCount;
    const found = wordList.slice(0, foundCount);
    const rest = wordList.slice(foundCount);
    const before = [marker, ...found].join(" ");
    const after = [marker, ...found.map((word, index) => (index === replaced ? newWord : word))].join(" ");

    return { lineList, editedIndex, before, after, lineAfter: [after, ...rest].join(" "), kerningKept: edited.kerningAfterList(before.length) };
  });

/** The text a line of content shows, each string read in the face set for it. */
function shownText(content: string, fonts: ReadonlyMap<string, FontEncoding>): string {
  let font: FontEncoding | undefined;
  let text = "";

  for (const instruction of tokenise(latin1Bytes(content))) {
    if (instruction.operator === "Tf") font = fonts.get(instruction.operands[0]?.name ?? "");
    if (TEXT_SHOWING.has(instruction.operator)) text += font?.decode(showTextBytes(instruction)) ?? "";
  }

  return text;
}

function rewritePage(lineList: readonly { content: string }[], before: string, after: string) {
  return rewriteContent({
    streams: [{ id: "page", content: latin1Bytes(lineList.map((line) => line.content).join("\n")), fonts: new Map([["F3", fontOf("F3", FONT_ALPHABET)]]) }],
    edits: [{ runId: "r0:0" as TextRunId, before, after }],
    redactions: [],
    fallbackFontName: FALLBACK,
    encodeFallback: (text) => latin1Bytes(text),
  });
}

describe("rewriting one line of a page", () => {
  it("leaves every other line byte for byte", async () => {
    await fc.assert(
      fc.property(pageArb, ({ lineList, editedIndex, before, after }) => {
        const outcome = rewritePage(lineList, before, after);

        expect(outcome.ok).toBe(true);
        if (!outcome.ok) return;

        const outLineList = latin1(outcome.streams.get("page") ?? latin1Bytes(lineList.map((line) => line.content).join("\n"))).split("\n");

        expect(outLineList).toHaveLength(lineList.length);
        lineList.forEach((line, index) => {
          if (index !== editedIndex) expect(outLineList[index]).toBe(line.content);
        });
      }),
    );
  });

  it("makes the edited line show the new text and the rest of it as it was, whichever face each letter lands in", async () => {
    await fc.assert(
      fc.property(pageArb, ({ lineList, editedIndex, before, after, lineAfter }) => {
        const outcome = rewritePage(lineList, before, after);

        expect(outcome.ok).toBe(true);
        if (!outcome.ok) return;

        const fonts = new Map([["F3", fontOf("F3", FONT_ALPHABET)], [FALLBACK, fontOf(FALLBACK, `${FONT_ALPHABET}kz`)]]);
        const outLine = latin1(outcome.streams.get("page") ?? new Uint8Array()).split("\n")[editedIndex] ?? lineList[editedIndex]?.content ?? "";

        expect(shownText(outLine, fonts)).toBe(lineAfter);
      }),
    );
  });

  it("keeps the kerning of the part of the line the edit did not reach", async () => {
    await fc.assert(
      fc.property(pageArb, ({ lineList, editedIndex, before, after, kerningKept }) => {
        const outcome = rewritePage(lineList, before, after);

        expect(outcome.ok).toBe(true);
        if (!outcome.ok) return;

        const outLine = latin1(outcome.streams.get("page") ?? new Uint8Array()).split("\n")[editedIndex] ?? "";
        const kerningList = tokenise(latin1Bytes(outLine))
          .filter((instruction) => instruction.operator === "TJ")
          .flatMap((instruction) => instruction.operands[0]?.items ?? [])
          .flatMap((item) => (item.kind === "number" ? [item.number] : []));

        expect(kerningList.slice(kerningList.length - kerningKept.length)).toEqual(kerningKept);
      }),
    );
  });

  it("asks for the fallback face exactly when the new text has a letter the font lacks", async () => {
    await fc.assert(
      fc.property(pageArb, ({ lineList, before, after }) => {
        const outcome = rewritePage(lineList, before, after);

        expect(outcome.ok).toBe(true);
        if (!outcome.ok) return;

        expect(outcome.fallbackFontsUsed).toEqual(/[kz]/.test(after) ? [FALLBACK] : []);
      }),
    );
  });
});
