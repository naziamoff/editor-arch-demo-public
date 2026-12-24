import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applySplices, encodeHexString, encodeLiteralString, latin1, latin1Bytes, nameKey, showTextBytes, tokenise, type Splice } from "./content-stream";

/**
 * The writer edits text by splicing operands it wrote itself into the page's stream, and finds runs by tokenising what
 * is there. Both rest on round trips that have to hold for any bytes, not only the strings a hand-written test thinks of.
 */

// Any bytes, with the ones the string syntax treats specially (CR, LF, parentheses, backslash) coming up often.
const byteArb = fc.oneof(fc.integer({ min: 0, max: 255 }), fc.constantFrom(0x0d, 0x0a, 0x28, 0x29, 0x5c));
const byteListArb = fc.array(byteArb, { maxLength: 64 }).map((byteList) => Uint8Array.from(byteList));

/** The bytes a `Tj` shows once the stream `prefix operand Tj` is read back. */
function shownBy(operand: Uint8Array): Uint8Array | undefined {
  const stream = new Uint8Array([...latin1Bytes("BT /F1 12 Tf "), ...operand, ...latin1Bytes(" Tj ET")]);
  const instruction = tokenise(stream).find((candidate) => candidate.operator === "Tj");

  return instruction === undefined ? undefined : showTextBytes(instruction);
}

describe("string operands round trip", () => {
  it("a literal string reads back as the bytes it was written from", async () => {
    await fc.assert(
      fc.property(byteListArb, (byteList) => {
        expect(shownBy(encodeLiteralString(byteList))).toEqual(byteList);
      }),
    );
  });

  it("a literal string holds no raw line break and no unescaped ( ) or \\, so any reader takes it as written", async () => {
    // The round trip above reads with our own tokeniser, which keeps a raw CR; the spec has readers turn one into LF.
    // This property states what the spec asks of the writer directly, without a reader to agree with.
    await fc.assert(
      fc.property(byteListArb, (byteList) => {
        const inner = encodeLiteralString(byteList).slice(1, -1);

        for (let i = 0; i < inner.length; i++) {
          const byte = inner[i];

          expect(byte === 0x0d || byte === 0x0a).toBe(false);

          if (byte === 0x5c) {
            i += 1;
          } else {
            expect(byte === 0x28 || byte === 0x29).toBe(false);
          }
        }
      }),
    );
  });

  it("a hex string reads back as the bytes it was written from", async () => {
    await fc.assert(
      fc.property(byteListArb, (byteList) => {
        expect(shownBy(encodeHexString(byteList))).toEqual(byteList);
      }),
    );
  });
});

describe("names round trip", () => {
  it("a name written with nameKey reads back as the same name, in one token", async () => {
    // Any character a name can hold (every byte but NUL, which PDF names may not contain), with the ones the syntax
    // treats specially (#, delimiters, spaces) and hex digits, which make `#` read as an escape, coming up often.
    const charArb = fc.oneof(
      fc.integer({ min: 1, max: 255 }).map((code) => String.fromCharCode(code)),
      fc.constantFrom(..."#/()<>[]{}% \t\n0123456789abcdefABCDEF"),
    );
    const nameArb = fc.string({ unit: charArb, minLength: 1, maxLength: 16 });

    await fc.assert(
      fc.property(nameArb, (name) => {
        const [instruction] = tokenise(latin1Bytes(`/${nameKey(name)} 12 Tf`));

        expect(instruction?.operator).toBe("Tf");
        expect(instruction?.operands[0]?.name).toBe(name);
      }),
    );
  });
});

describe("splices", () => {
  /** Non-overlapping splices over a buffer of `size` bytes, in any order. */
  const spliceListArb = (size: number) =>
    fc
      .uniqueArray(fc.nat({ max: size }), { maxLength: 8 })
      .chain((cutList) => {
        const sorted = [...cutList].sort((a, b) => a - b);
        const pairList = sorted.flatMap((start, index) => (index % 2 === 0 ? [[start, sorted[index + 1] ?? start] as const] : []));

        return fc.tuple(...pairList.map(([start, end]) => byteListArb.map((replacement): Splice => ({ start, end, replacement }))));
      })
      .chain((spliceList) => fc.shuffledSubarray(spliceList, { minLength: spliceList.length }));

  const bufferWithSplicesArb = byteListArb.chain((buffer) => fc.tuple(fc.constant(buffer), spliceListArb(buffer.length)));

  it("copies every byte outside the splices as it was, and puts each replacement where its span was", async () => {
    await fc.assert(
      fc.property(bufferWithSplicesArb, ([buffer, spliceList]) => {
        const ordered = [...spliceList].sort((a, b) => a.start - b.start);
        let expected: number[] = [];
        let read = 0;

        for (const { start, end, replacement } of ordered) {
          expected = [...expected, ...buffer.subarray(read, start), ...replacement];
          read = end;
        }

        expect(latin1(applySplices(buffer, spliceList))).toBe(latin1(Uint8Array.from([...expected, ...buffer.subarray(read)])));
      }),
    );
  });

  it("splicing every span with its own bytes gives the buffer back", async () => {
    await fc.assert(
      fc.property(bufferWithSplicesArb, ([buffer, spliceList]) => {
        const unchanged = spliceList.map(({ start, end }) => ({ start, end, replacement: buffer.slice(start, end) }));

        expect(applySplices(buffer, unchanged)).toEqual(buffer);
      }),
    );
  });
});
