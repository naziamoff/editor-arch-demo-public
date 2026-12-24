import * as fc from "fast-check";
import { PDFDocument, PDFName, PDFRawStream, type PDFContext } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { latin1Bytes } from "./content-stream";
import { readFontEncodings } from "./font-encoding";

/**
 * Editing a line means decoding the bytes a font shows and encoding the new text back into that font's codes. Get
 * either wrong and the page shows other letters, which nothing downstream notices. These properties build fonts with
 * random code tables, in each code layout a PDF uses, and hold the two directions together.
 */

/** How a font's bytes split into codes, and which codes it may use. */
type Layout = {
  readonly name: string;
  readonly composite: boolean;
  /** The codespace an embedded CMap declares; null for Identity-H, or a simple font's single bytes. */
  readonly codespace: string | null;
  /** A code the layout allows, and how many bytes it takes. */
  readonly codeArb: fc.Arbitrary<{ code: number; width: number }>;
};

/** Codes from `low` to `high`, with the two ends, where off-by-one mistakes live, coming up often. */
const codeIn = (low: number, high: number, width: number) =>
  fc.oneof(fc.integer({ min: low, max: high }), fc.constantFrom(low, high)).map((code) => ({ code, width }));

const LAYOUT_LIST: readonly Layout[] = [
  { name: "simple font, one byte", composite: false, codespace: null, codeArb: codeIn(0, 0xff, 1) },
  {
    name: "composite font, one-byte CMap (macOS)",
    composite: true,
    codespace: "1 begincodespacerange <00> <FF> endcodespacerange",
    codeArb: codeIn(0, 0xff, 1),
  },
  { name: "composite font, Identity-H", composite: true, codespace: null, codeArb: codeIn(0, 0xffff, 2) },
  {
    name: "composite font, one and two bytes told apart by the first",
    composite: true,
    codespace: "2 begincodespacerange <00> <80> <8140> <FFFF> endcodespacerange",
    codeArb: fc.oneof(codeIn(0, 0x80, 1), codeIn(0x8140, 0xffff, 2)),
  },
];

// Letters from several scripts, outside the surrogate range, and now and then one beyond the BMP (two UTF-16 units).
const characterArb = fc.oneof(
  { weight: 5, arbitrary: fc.integer({ min: 0x21, max: 0xd7ff }).map((cp) => String.fromCodePoint(cp)) },
  { weight: 1, arbitrary: fc.integer({ min: 0x1f300, max: 0x1f6ff }).map((cp) => String.fromCodePoint(cp)) },
);

/** A layout and a code table for it: distinct codes, each showing a distinct character. */
const fontArb = fc.constantFrom(...LAYOUT_LIST).chain((layout) =>
  fc
    .uniqueArray(fc.tuple(layout.codeArb, characterArb), {
      minLength: 1,
      maxLength: 24,
      selector: ([{ code }]) => code,
    })
    .filter((entryList) => new Set(entryList.map(([, character]) => character)).size === entryList.length)
    .map((entryList) => ({ layout, entryList: entryList.map(([{ code, width }, character]) => ({ code, width, character })) })),
);

const hex = (value: number, width: number) => value.toString(16).toUpperCase().padStart(width * 2, "0");

/** UTF-16BE, as a ToUnicode CMap writes what a code stands for. */
function utf16Hex(character: string): string {
  return [...character].flatMap((part) => {
    const cp = part.codePointAt(0) ?? 0;

    if (cp < 0x10000) return [hex(cp, 2)];

    const offset = cp - 0x10000;

    return [hex(0xd800 + (offset >> 10), 2), hex(0xdc00 + (offset & 0x3ff), 2)];
  }).join("");
}

type Entry = { code: number; width: number; character: string };

async function buildEncoding(layout: Layout, entryList: readonly Entry[]) {
  const { context } = await PDFDocument.create();
  const stream = (context_: PDFContext, text: string) => context_.register(PDFRawStream.of(context_.obj({}), latin1Bytes(text)));
  const bfchar = entryList.map(({ code, width, character }) => `<${hex(code, width)}> <${utf16Hex(character)}>`).join(" ");
  const toUnicode = stream(context, `${layout.codespace ?? ""} ${entryList.length} beginbfchar ${bfchar} endbfchar`);
  const font = layout.composite
    ? { Type: "Font", Subtype: "Type0", BaseFont: "Test", Encoding: layout.codespace === null ? PDFName.of("Identity-H") : stream(context, layout.codespace), ToUnicode: toUnicode }
    : { Type: "Font", Subtype: "TrueType", BaseFont: "Test", ToUnicode: toUnicode };
  const resources = context.obj({ Font: context.obj({ F1: context.register(context.obj(font)) }) });
  const encoding = readFontEncodings(resources, context).get("F1");

  if (encoding === undefined) throw new Error("the font was not read");

  return encoding;
}

/** A font and a text written only in its characters. */
const fontAndTextArb = fontArb.chain((font) =>
  fc.tuple(fc.constant(font), fc.array(fc.constantFrom(...font.entryList.map(({ character }) => character)), { maxLength: 20 }).map((list) => list.join(""))),
);

describe("font encodings", () => {
  it("decoding what was encoded gives the text back, in every code layout", async () => {
    await fc.assert(
      fc.asyncProperty(fontAndTextArb, async ([{ layout, entryList }, text]) => {
        const encoding = await buildEncoding(layout, entryList);
        const bytes = encoding.encode(text);

        expect(bytes).not.toBeNull();
        expect(encoding.decode(bytes ?? new Uint8Array())).toBe(text);
      }),
    );
  });

  it("writes each character in exactly as many bytes as its code takes", async () => {
    await fc.assert(
      fc.asyncProperty(fontAndTextArb, async ([{ layout, entryList }, text]) => {
        const encoding = await buildEncoding(layout, entryList);
        const widthOf = new Map(entryList.map(({ character, width }) => [character, width]));
        const expectedLength = [...text].reduce((sum, character) => sum + (widthOf.get(character) ?? 0), 0);

        expect(encoding.encode(text)?.length).toBe(expectedLength);
      }),
    );
  });

  it("splits encoded bytes into codes that cover them end to end and spell the text", async () => {
    await fc.assert(
      fc.asyncProperty(fontAndTextArb, async ([{ layout, entryList }, text]) => {
        const encoding = await buildEncoding(layout, entryList);
        const bytes = encoding.encode(text) ?? new Uint8Array();
        const codeList = encoding.codes?.(bytes) ?? [];

        codeList.forEach((code, index) => expect(code.start).toBe(index === 0 ? 0 : codeList[index - 1]?.end));
        expect(codeList.at(-1)?.end ?? 0).toBe(bytes.length);
        expect(codeList.map((code) => code.text).join("")).toBe(text);
      }),
    );
  });

  it("refuses a text with a character the font has no code for, rather than guess", async () => {
    await fc.assert(
      fc.asyncProperty(fontAndTextArb, characterArb, fc.nat(), async ([{ layout, entryList }, text], extra, at) => {
        fc.pre(!entryList.some(({ character }) => character === extra));

        const encoding = await buildEncoding(layout, entryList);
        const characterList = [...text];
        const index = at % (characterList.length + 1);

        expect(encoding.encode([...characterList.slice(0, index), extra, ...characterList.slice(index)].join(""))).toBeNull();
      }),
    );
  });
});
