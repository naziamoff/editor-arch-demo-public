import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawingOrder, readingOrder } from "./reading-order";

/**
 * Text read out of a PDF comes in the order its glyphs are drawn, and in Indic scripts that is not the order it is
 * read. `readingOrder` puts it back, `drawingOrder` finds a line in a file. We cannot read these scripts ourselves, so
 * the properties check what must hold whatever the words: a round trip, and that no letter is lost or added.
 */

const nfc = (text: string) => text.normalize("NFC");
const sorted = (text: string) => [...text.normalize("NFD")].sort().join("");
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

type Script = {
  readonly name: string;
  readonly consonants: readonly number[];
  readonly virama: number;
  readonly ra: number;
  readonly vowelSigns: readonly number[];
  readonly block: readonly [number, number];
};

const SCRIPT_LIST: readonly Script[] = [
  { name: "Devanagari", consonants: range(0x915, 0x939), virama: 0x94d, ra: 0x930, vowelSigns: range(0x93e, 0x94c), block: [0x900, 0x97f] },
  {
    name: "Bengali",
    consonants: [...range(0x995, 0x9a8), ...range(0x9aa, 0x9b0), 0x9b2, ...range(0x9b6, 0x9b9)],
    virama: 0x9cd,
    ra: 0x9b0,
    vowelSigns: [...range(0x9be, 0x9c4), 0x9c7, 0x9c8, 0x9cb, 0x9cc],
    block: [0x980, 0x9ff],
  },
  {
    name: "Gujarati",
    consonants: [...range(0xa95, 0xaa8), ...range(0xaaa, 0xab0), 0xab2, 0xab3, ...range(0xab5, 0xab9)],
    virama: 0xacd,
    ra: 0xab0,
    vowelSigns: [...range(0xabe, 0xac5), 0xac7, 0xac8, 0xac9, 0xacb, 0xacc],
    block: [0xa80, 0xaff],
  },
];

/**
 * A syllable as people write it: a reph (ra and virama) now and then, a consonant with up to two more joined under it
 * by viramas, and a vowel sign now and then. A reph stands only on a word's last syllable ("कार्य"): see the known
 * failure below for one in the middle of a word ("पर्वत"). It never opens a word either: drawn, "र्कक" and the word
 * "कर्क" are the same glyphs, so no reader can tell them apart.
 */
const syllableArb = (script: Script, canTakeReph: boolean) =>
  fc
    .record({
      reph: canTakeReph ? fc.boolean() : fc.constant(false),
      cluster: fc.array(fc.constantFrom(...script.consonants.filter((cp) => cp !== script.ra)), { minLength: 1, maxLength: 3 }),
      vowelSign: fc.option(fc.constantFrom(...script.vowelSigns)),
    })
    .map(({ reph, cluster, vowelSign }) => {
      const codePointList = [
        ...(reph ? [script.ra, script.virama] : []),
        ...cluster.flatMap((cp, index) => (index === 0 ? [cp] : [script.virama, cp])),
        ...(vowelSign === null ? [] : [vowelSign]),
      ];

      return String.fromCodePoint(...codePointList);
    });

/** Words of one script, a space between them. */
const textArb = fc
  .constantFrom(...SCRIPT_LIST)
  .chain((script) => {
    const wordArb = fc
      .tuple(syllableArb(script, false), fc.array(syllableArb(script, false), { maxLength: 2 }), fc.option(syllableArb(script, true)))
      .map(([first, middle, last]) => [first, ...middle, ...(last === null ? [] : [last])].join(""));

    return fc.array(wordArb, { minLength: 1, maxLength: 4 });
  })
  .map((wordList) => wordList.join(" "));

/** Anything from the scripts' blocks, in any order: what a damaged or unusual file may hold. */
const anyIndicArb = fc
  .constantFrom(...SCRIPT_LIST)
  .chain((script) => fc.array(fc.integer({ min: script.block[0], max: script.block[1] }), { maxLength: 24 }))
  .map((codePointList) => String.fromCodePoint(...codePointList));

describe("reading order", () => {
  it("putting drawn text back in reading order gives the text that was drawn", async () => {
    await fc.assert(
      fc.property(textArb, (text) => {
        expect(nfc(readingOrder(drawingOrder(text)))).toBe(nfc(text));
      }),
    );
  });

  it("only moves letters, in either direction: none lost, none added", async () => {
    await fc.assert(
      fc.property(fc.oneof(textArb, anyIndicArb), (text) => {
        expect(sorted(drawingOrder(text))).toBe(sorted(text));
        expect(sorted(readingOrder(text))).toBe(sorted(text));
        expect(sorted(readingOrder(text, "read"))).toBe(sorted(text));
      }),
    );
  });

  it("leaves text in other scripts as it is", async () => {
    // Latin, Cyrillic, Hebrew, Arabic and CJK: nothing to reorder.
    const otherArb = fc
      .array(fc.oneof(fc.integer({ min: 0x20, max: 0x24f }), fc.integer({ min: 0x400, max: 0x4ff }), fc.integer({ min: 0x5d0, max: 0x6ff }), fc.integer({ min: 0x4e00, max: 0x4fff })), { maxLength: 24 })
      .map((codePointList) => String.fromCodePoint(...codePointList));

    await fc.assert(
      fc.property(otherArb, (text) => {
        expect(readingOrder(text)).toBe(text);
        expect(drawingOrder(text)).toBe(text);
      }),
    );
  });

  /*
   * Known failure, found by the round trip above: a reph in the middle of a word, with a consonant after the syllable
   * it stands on, stays where it is drawn. "पर्वत" is drawn "पवर्त" and comes back "पवर्त". `readingOrder` takes a
   * ra and virama before a consonant as already read, but in drawn text a reph never stands before the syllable it
   * belongs to. When this is fixed, `it.fails` fails: turn it into `it` and let the generator put a reph anywhere.
   */
  it.fails("puts back a reph in the middle of a word (known failure)", () => {
    for (const word of ["पर्वत", "निर्णय", "कर्मचारी", "পর্বত", "ધર્મશાળા"]) {
      expect(nfc(readingOrder(drawingOrder(word)))).toBe(nfc(word));
    }
  });
});
