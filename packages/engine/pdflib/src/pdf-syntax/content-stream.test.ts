import { describe, expect, it } from "vitest";
import {
  applySplices,
  encodeHexString,
  encodeLiteralString,
  latin1,
  latin1Bytes,
  nameKey,
  showTextBytes,
  tokenise,
} from "./content-stream";
import {
  PDFDocument,
  type PDFContext,
  type PDFDict,
  PDFName,
  PDFRawStream,
  type PDFRef,
} from "pdf-lib";
import { parseCodespace, parseToUnicode, readFontEncodings } from "./font-encoding";

const bytes = latin1Bytes;

describe("tokenise", () => {
  it("reads operators with their operands", () => {
    const out = tokenise(bytes("BT /F1 12 Tf 72 700 Td (Hello) Tj ET"));
    expect(out.map((i) => i.operator)).toEqual(["BT", "Tf", "Td", "Tj", "ET"]);
    expect(out[1]?.operands.map((t) => t.name ?? t.number)).toEqual(["F1", 12]);
  });

  it("records byte spans that address the original buffer exactly", () => {
    const source = bytes("BT (Hello) Tj ET");
    const tj = tokenise(source).find((i) => i.operator === "Tj");
    const operand = tj?.operands[0];
    expect(operand).toBeDefined();
    expect(latin1(source.subarray(operand?.start ?? 0, operand?.end ?? 0))).toBe(
      "(Hello)"
    );
  });

  it("decodes literal-string escapes", () => {
    const [tj] = tokenise(bytes("(a\\(b\\)c\\\\d\\101\\n) Tj"));
    expect(latin1(showTextBytes(tj!))).toBe("a(b)c\\dA\n");
  });

  it("decodes every escape a literal string can hold", () => {
    const text = (source: string) => latin1(showTextBytes(tokenise(bytes(`${source} Tj`))[0]!));

    expect(text("(\\t\\b\\f\\r\\n)")).toBe("\t\b\f\r\n");
    // A backslash before a line break joins the lines, whichever break it is.
    expect(text("(ab\\\ncd)")).toBe("abcd");
    expect(text("(ab\\\r\ncd)")).toBe("abcd");
    expect(text("(ab\\\rcd)")).toBe("abcd");
    // Octal takes one to three digits and stops at the first that is not one.
    expect(text("(\\7)")).toBe("\x07");
    expect(text("(\\0053)")).toBe("\x053");
    expect(text("(\\18)")).toBe("\x018");
    expect(text("(\\101\\60)")).toBe("A0");
    // Any other escaped character stands for itself.
    expect(text("(\\q)")).toBe("q");
  });

  it("handles balanced parentheses inside a literal string", () => {
    const [tj] = tokenise(bytes("(outer (inner) tail) Tj"));
    expect(latin1(showTextBytes(tj!))).toBe("outer (inner) tail");
  });

  it("decodes hex strings, padding an odd final digit", () => {
    const [tj] = tokenise(bytes("<48656C6C6F> Tj"));
    expect(latin1(showTextBytes(tj!))).toBe("Hello");
    const [odd] = tokenise(bytes("<4> Tj"));
    expect(showTextBytes(odd!)[0]).toBe(0x40);
  });

  it("reads hex digits in either case, and skips what is not one", () => {
    const text = (source: string) => latin1(showTextBytes(tokenise(bytes(`${source} Tj`))[0]!));

    expect(text("<48656c6C6f>")).toBe("Hello");
    expect(text("<48 65\n6C 6C 6F>")).toBe("Hello");
    expect(text("<4 8 6 9>")).toBe("Hi");
  });

  it("collects every string in a TJ array", () => {
    const [tj] = tokenise(bytes("[(Hel) -120 (lo) 25 ( wor) (ld)] TJ"));
    expect(latin1(showTextBytes(tj!))).toBe("Hello world");
  });

  it("skips comments", () => {
    const out = tokenise(bytes("% a comment (with parens)\n(text) Tj"));
    expect(out.map((i) => i.operator)).toEqual(["Tj"]);
    expect(tokenise(bytes("% ends at a carriage return\r(text) Tj")).map((i) => i.operator)).toEqual(["Tj"]);
  });

  it("spans an instruction from its first operand to its operator", () => {
    const source = bytes("BT /F1 12 Tf ET");
    const tf = tokenise(source).find((i) => i.operator === "Tf");

    expect(latin1(source.subarray(tf?.start ?? 0, tf?.end ?? 0))).toBe("/F1 12 Tf");
  });

  it("reads numbers in every form PDF writes them, and nothing else as one", () => {
    const [td] = tokenise(bytes("-.5 +3 4. 0.25 Td"));

    expect(td?.operands.map((t) => t.number)).toEqual([-0.5, 3, 4, 0.25]);
    expect(tokenise(bytes("1.2.3 a1")).map((i) => i.operator)).toEqual(["1.2.3", "a1"]);
  });

  it("takes true, false and null as operands, not operators", () => {
    const [instruction] = tokenise(bytes("true false null /X op"));

    expect(instruction?.operator).toBe("op");
    expect(instruction?.operands.map((t) => t.name)).toEqual(["true", "false", "null", "X"]);
  });

  it("reads a dictionary operand whole, a '>>' inside its strings included", () => {
    const source = bytes("/Span <</Alt (a >> b) /MCID 0>> BDC (x) Tj EMC");
    const out = tokenise(source);
    const dict = out[0]?.operands[1];

    expect(out.map((i) => i.operator)).toEqual(["BDC", "Tj", "EMC"]);
    expect(dict?.kind).toBe("dict");
    expect(dict?.items?.map((t) => t.name ?? t.number)).toEqual(["Alt", undefined, "MCID", 0]);
    expect(latin1(source.subarray(dict?.start ?? 0, dict?.end ?? 0))).toBe("<</Alt (a >> b) /MCID 0>>");
    expect(latin1(showTextBytes(out[1]!))).toBe("x");
  });

  it("reads an array inside an array, and stops one cut short at the end", () => {
    const [instruction] = tokenise(bytes("[(a) [1 2] ] op"));

    expect(instruction?.operands[0]?.items?.map((t) => t.kind)).toEqual(["string", "array"]);
    expect(tokenise(bytes("[(a) 1"))).toEqual([]);
  });

  // An inline image's binary payload will contain bytes that look like
  // operators. If the tokeniser desynchronises here, every byte offset after
  // it is wrong and the rewrite corrupts the page.
  it("swallows an inline image whole, including operator-shaped binary", () => {
    const payload = "\x00\x01BT (x) Tj ET\xff\xfe";
    const out = tokenise(bytes(`q BI /W 2 /H 2 ID ${payload} EI Q (after) Tj`));
    expect(out.map((i) => i.operator)).toEqual(["q", "BI", "Q", "Tj"]);
    expect(latin1(showTextBytes(out[3]!))).toBe("after");
  });

  it("ends an inline image only at an EI that stands alone", () => {
    // "xEI" has no space before it and "EIQ" runs on into a word: neither ends the image.
    const out = tokenise(bytes("BI /W 2 ID xEI EIQ cd EI Q (after) Tj"));

    expect(out.map((i) => i.operator)).toEqual(["BI", "Q", "Tj"]);
    expect(latin1(showTextBytes(out[2]!))).toBe("after");
  });

  it("starts an inline image's data only at an ID that stands alone", () => {
    const out = tokenise(bytes("BI /IDs 1 ID x EI Q"));

    expect(out.map((i) => i.operator)).toEqual(["BI", "Q"]);
  });

  it("ends an inline image with the stream when no EI follows, or right at the end", () => {
    const cut = bytes("q BI /W 2 ID abc");
    const atEnd = bytes("BI ID x EI");

    expect(tokenise(cut).map((i) => [i.operator, i.end])).toEqual([["q", 1], ["BI", cut.length]]);
    expect(tokenise(atEnd).map((i) => [i.operator, i.start, i.end])).toEqual([["BI", 0, atEnd.length]]);
  });

  it("does not loop on a stray closing bracket", () => {
    expect(() => tokenise(bytes("] ) >> (ok) Tj"))).not.toThrow();
  });

  it("returns nothing for an empty stream", () => {
    expect(tokenise(new Uint8Array(0))).toEqual([]);
  });
});

describe("nameKey", () => {
  it("escapes what a name cannot hold bare, as the dictionaries key it", () => {
    expect(nameKey("Fm0")).toBe("Fm0");
    expect(nameKey("Fm 0")).toBe("Fm#200");
    expect(nameKey("Logo\u00e9")).toBe("Logo#E9");
    expect(nameKey("A#41")).toBe("A#2341");
    expect(nameKey("a/b(c)")).toBe("a#2Fb#28c#29");
    expect(nameKey("~\u007f!")).toBe("~#7F!");
  });

  it("gives back what the tokeniser read, and the key pdf-lib holds for it", () => {
    for (const written of ["/Plain", "/Fm#200", "/Logo#E9", "/A#2341"]) {
      const name = tokenise(bytes(`${written} Do`))[0]?.operands[0]?.name ?? "";
      expect(`/${nameKey(name)}`).toBe(written);
      expect(PDFName.of(nameKey(name)).asString()).toBe(written);
    }
  });
});

describe("encoding strings", () => {
  it("escapes only the characters that must be escaped", () => {
    expect(latin1(encodeLiteralString(bytes("a(b)c\\d")))).toBe("(a\\(b\\)c\\\\d)");
  });

  it("round-trips through the tokeniser", () => {
    const original = bytes("weird \\ ( ) text");
    const encoded = encodeLiteralString(original);
    const [tj] = tokenise(new Uint8Array([...encoded, ...bytes(" Tj")]));
    expect(latin1(showTextBytes(tj!))).toBe(latin1(original));
  });

  it("writes hex strings uppercase and padded", () => {
    expect(latin1(encodeHexString(new Uint8Array([0x0a, 0xff])))).toBe("<0AFF>");
  });
});

describe("applySplices", () => {
  it("copies everything outside a splice verbatim", () => {
    const source = bytes("BT (Hello) Tj ET");
    const out = applySplices(source, [
      { start: 3, end: 10, replacement: bytes("(Goodbye)") },
    ]);
    expect(latin1(out)).toBe("BT (Goodbye) Tj ET");
  });

  it("is the identity when there are no splices", () => {
    const source = bytes("q 1 0 0 1 0 0 cm Q");
    expect(applySplices(source, [])).toEqual(source);
  });

  it("applies several splices in any submitted order", () => {
    const source = bytes("(a) Tj (b) Tj");
    const out = applySplices(source, [
      { start: 7, end: 10, replacement: bytes("(second)") },
      { start: 0, end: 3, replacement: bytes("(first)") },
    ]);
    expect(latin1(out)).toBe("(first) Tj (second) Tj");
  });

  it("refuses overlapping splices rather than corrupting the stream", () => {
    expect(() =>
      applySplices(bytes("(hello) Tj"), [
        { start: 0, end: 5, replacement: bytes("x") },
        { start: 3, end: 7, replacement: bytes("y") },
      ])
    ).toThrow(/overlapping/);
  });
});

describe("parseToUnicode", () => {
  it("reads bfchar mappings", () => {
    const cmap = bytes(
      "/CIDInit /ProcSet findresource begin begincmap\n" +
        "1 begincodespacerange <0000> <FFFF> endcodespacerange\n" +
        "2 beginbfchar\n<0003> <0020>\n<0024> <0041>\nendbfchar\n" +
        "endcmap"
    );
    const { map, bytesPerCode } = parseToUnicode(cmap);
    expect(bytesPerCode).toBe(2);
    expect(map.get(0x0003)).toBe(" ");
    expect(map.get(0x0024)).toBe("A");
  });

  it("expands a bfrange with a scalar destination", () => {
    const { map } = parseToUnicode(
      bytes("1 beginbfrange\n<0025> <0027> <0042>\nendbfrange")
    );
    expect(map.get(0x25)).toBe("B");
    expect(map.get(0x26)).toBe("C");
    expect(map.get(0x27)).toBe("D");
  });

  it("expands a bfrange with an array destination", () => {
    const { map } = parseToUnicode(
      bytes("1 beginbfrange\n<0030> <0032> [<0058> <0059> <005A>]\nendbfrange")
    );
    expect([map.get(0x30), map.get(0x31), map.get(0x32)]).toEqual(["X", "Y", "Z"]);
  });

  it("is empty for a CMap it cannot read, rather than guessing", () => {
    expect(parseToUnicode(bytes("nonsense")).map.size).toBe(0);
  });
});

describe("parseCodespace", () => {
  it("reads single-byte and two-byte ranges", () => {
    const ranges = parseCodespace(
      bytes("2 begincodespacerange <00> <80> <8140> <FFFF> endcodespacerange")
    );
    expect(ranges).toEqual([
      { low: 0x00, high: 0x80, bytes: 1 },
      { low: 0x8140, high: 0xffff, bytes: 2 },
    ]);
  });

  it("is empty for a CMap that declares none", () => {
    expect(parseCodespace(bytes("1 beginbfchar <41> <0041> endbfchar"))).toEqual([]);
  });
});

/**
 * The composite-font regression.
 *
 * A macOS-produced document: `Type0` fonts whose embedded CMap declares a
 * `<00> <FF>` codespace, text set as kerned `TJ` arrays of one-byte strings.
 * The reader used to assume every composite font was two bytes per code,
 * decode `(Lor)` as one and a half codes, find nothing, and the rewriter then
 * reported the line as absent — so an edit to it was left out of the export
 * without a word.
 */
describe("readFontEncodings for composite fonts", () => {
  const cmap = (context: PDFContext, text: string) =>
    context.register(PDFRawStream.of(context.obj({}), bytes(text)));

  const resourcesWith = (
    context: PDFContext,
    font: Record<string, string | PDFName | PDFRef>
  ): PDFDict =>
    context.obj({
      Font: context.obj({ "F3.0": context.register(context.obj(font)) }),
    });

  it("takes the code width from the font's own CMap, not from its being composite", async () => {
    const { context } = await PDFDocument.create();
    const resources = resourcesWith(context, {
      Type: "Font",
      Subtype: "Type0",
      BaseFont: "HelveticaNeue-Light",
      Encoding: cmap(
        context,
        "1 begincodespacerange <00> <FF> endcodespacerange " +
          "1 begincidrange <00> <FF> 0 endcidrange"
      ),
      ToUnicode: cmap(
        context,
        "1 begincodespacerange <20> <7E> endcodespacerange " +
          "4 beginbfchar <20> <0020> <4C> <004C> <6F> <006F> <72> <0072> endbfchar"
      ),
    });
    const encoding = readFontEncodings(resources, context).get("F3.0");
    expect(encoding).toBeDefined();
    if (!encoding) return;

    expect(encoding.composite).toBe(true);
    expect(encoding.bytesPerCode).toBe(1);
    expect(encoding.complete).toBe(true);
    expect(encoding.decode(bytes("Lor"))).toBe("Lor");
    expect([...(encoding.encode("Lor") ?? [])]).toEqual([0x4c, 0x6f, 0x72]);
    // A character the font has no code for is refused, not guessed.
    expect(encoding.encode("Lork")).toBeNull();
  });

  it("keeps two-byte codes for Identity-H", async () => {
    const { context } = await PDFDocument.create();
    const resources = resourcesWith(context, {
      Type: "Font",
      Subtype: "Type0",
      BaseFont: "ABCDEF+Calibri",
      Encoding: PDFName.of("Identity-H"),
      ToUnicode: cmap(
        context,
        "1 begincodespacerange <0000> <FFFF> endcodespacerange " +
          "2 beginbfchar <0003> <0020> <0024> <0041> endbfchar"
      ),
    });
    const encoding = readFontEncodings(resources, context).get("F3.0");
    expect(encoding?.bytesPerCode).toBe(2);
    expect(encoding?.decode(Uint8Array.from([0x00, 0x24, 0x00, 0x03]))).toBe("A ");
    expect([...(encoding?.encode("A") ?? [])]).toEqual([0x00, 0x24]);
  });

  it("walks a mixed-width codespace by its leading byte", async () => {
    const { context } = await PDFDocument.create();
    const resources = resourcesWith(context, {
      Type: "Font",
      Subtype: "Type0",
      BaseFont: "MS-Mincho",
      Encoding: cmap(
        context,
        "2 begincodespacerange <00> <80> <8140> <FFFF> endcodespacerange"
      ),
      ToUnicode: cmap(
        context,
        "2 begincodespacerange <00> <80> <8140> <FFFF> endcodespacerange " +
          "2 beginbfchar <41> <0041> <8142> <3042> endbfchar"
      ),
    });
    const encoding = readFontEncodings(resources, context).get("F3.0");
    expect(encoding?.decode(Uint8Array.from([0x41, 0x81, 0x42, 0x41]))).toBe("A\u3042A");
    expect([...(encoding?.encode("A\u3042") ?? [])]).toEqual([0x41, 0x81, 0x42]);
  });

  it("still refuses a composite font that has no ToUnicode CMap", async () => {
    const { context } = await PDFDocument.create();
    const resources = resourcesWith(context, {
      Type: "Font",
      Subtype: "Type0",
      BaseFont: "Mystery",
      Encoding: PDFName.of("Identity-H"),
    });
    const encoding = readFontEncodings(resources, context).get("F3.0");
    expect(encoding?.complete).toBe(false);
    expect(encoding?.decode(Uint8Array.from([0x00, 0x24]))).toBe("");
  });
});
