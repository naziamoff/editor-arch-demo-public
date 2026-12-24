import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { wrapTextToLines, type MeasureWidth } from "./wrap-text-to-lines";

/** What a typed text box is split into before it reaches the page: no line may run past the edge and no letter may be lost. */

// A font whose letters differ in width, as real ones do: "m" and "w" twice as wide as "i" and "l".
const WIDTH_BY_CHAR: Record<string, number> = { i: 3, l: 3, m: 12, w: 12, " ": 4 };
const measureWidth: MeasureWidth = (text) => [...text].reduce((sum, char) => sum + (WIDTH_BY_CHAR[char] ?? 7), 0);

const textArb = fc.stringMatching(/^[a-z ilmw\n\t]{0,80}$/);

/**
 * A text and a box width. Half the time the width is exactly that of the text's first few words on one line: the
 * boundary where a line just fits, which a random width almost never hits.
 */
const textAndWidthArb = textArb.chain((text) => {
  const wordList = text.split(/\s+/).filter((word) => word.length > 0);
  const exactWidthList = wordList.map((_, index) => measureWidth(wordList.slice(0, index + 1).join(" "))).filter((width) => width >= 12);
  const widthArb = exactWidthList.length === 0 ? fc.integer({ min: 12, max: 200 }) : fc.oneof(fc.integer({ min: 12, max: 200 }), fc.constantFrom(...exactWidthList));

  return fc.tuple(fc.constant(text), widthArb);
});

describe("wrapTextToLines", () => {
  it("no line is wider than the box, unless it is a single letter that alone does not fit", async () => {
    await fc.assert(
      fc.property(textAndWidthArb, ([text, maxWidth]) => {
        for (const line of wrapTextToLines(text, maxWidth, measureWidth)) {
          if ([...line].length > 1) expect(measureWidth(line)).toBeLessThanOrEqual(maxWidth);
        }
      }),
    );
  });

  it("keeps every letter, in order: only the whitespace between words changes", async () => {
    await fc.assert(
      fc.property(textAndWidthArb, ([text, maxWidth]) => {
        const letters = (value: string) => value.replace(/\s+/g, "");

        expect(letters(wrapTextToLines(text, maxWidth, measureWidth).join(""))).toBe(letters(text));
      }),
    );
  });

  it("a line never starts or ends with a space, and is never empty", async () => {
    await fc.assert(
      fc.property(textAndWidthArb, ([text, maxWidth]) => {
        for (const line of wrapTextToLines(text, maxWidth, measureWidth)) {
          expect(line).toBe(line.trim());
          expect(line.length).toBeGreaterThan(0);
        }
      }),
    );
  });

  it("fills each line greedily: the next line's first word would not have fitted on it", async () => {
    await fc.assert(
      fc.property(textAndWidthArb, ([text, maxWidth]) => {
        // Only texts whose every word fits: a word too long for any line is cut into pieces by its own rule.
        fc.pre(text.split(/\s+/).every((word) => measureWidth(word) <= maxWidth));

        const lineList = wrapTextToLines(text, maxWidth, measureWidth);

        lineList.slice(1).forEach((line, index) => {
          const firstWord = line.split(" ")[0] ?? "";

          expect(measureWidth(`${lineList[index]} ${firstWord}`)).toBeGreaterThan(maxWidth);
        });
      }),
    );
  });

  it("a word that fits the box is never split across lines", async () => {
    await fc.assert(
      fc.property(textAndWidthArb, ([text, maxWidth]) => {
        const lineWordList = wrapTextToLines(text, maxWidth, measureWidth).flatMap((line) => line.split(" "));

        for (const word of text.split(/\s+/).filter((candidate) => candidate.length > 0 && measureWidth(candidate) <= maxWidth)) {
          expect(lineWordList).toContain(word);
        }
      }),
    );
  });
});
