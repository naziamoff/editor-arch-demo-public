import type { Redaction, TextRunId, TextStyle, TextStyleEdit } from "./model";
import { type FontEncoding, latin1, latin1Bytes } from "../pdf-syntax";
import { describe, expect, it } from "vitest";
import { rewriteContent } from "./text-rewrite";
import { alignRun } from "./styled";

/**
 * Styling part of a run.
 *
 * The contract is the one a whole-run restyle keeps, applied to a stretch:
 * the characters outside the stretch keep their exact codes and kerning, the
 * characters inside it keep theirs too unless their face changes, and every
 * piece of state a stretch changes is put back when it ends.
 */

/** A one-byte font that shows exactly the characters given. */
function fontOf(name: string, alphabet: string): FontEncoding {
  const map = new Map<number, string>();
  for (const ch of alphabet) map.set(ch.charCodeAt(0), ch);
  return {
    resourceName: name,
    bytesPerCode: 1,
    composite: false,
    complete: true,
    source: "to-unicode",
    decode: (bytes) => Array.from(bytes, (b) => map.get(b) ?? "").join(""),
    encode: (text) => {
      const out: number[] = [];
      for (const ch of text) {
        if (!map.has(ch.charCodeAt(0))) return null;
        out.push(ch.charCodeAt(0));
      }
      return Uint8Array.from(out);
    },
  };
}

/**
 * A two-byte font whose codes mean nothing to Helvetica: "R" is <0035>, the
 * way a subset Identity-H font numbers its glyphs.
 */
function identityFont(name: string, alphabet: string): FontEncoding {
  const byCode = new Map<number, string>();
  [...alphabet].forEach((ch, index) => byCode.set(0x30 + index, ch));
  const byChar = new Map([...byCode].map(([code, ch]) => [ch, code]));
  const codes = (bytes: Uint8Array) => {
    const out: { start: number; end: number; text: string }[] = [];
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      const code = (bytes[i] ?? 0) * 256 + (bytes[i + 1] ?? 0);
      out.push({ start: i, end: i + 2, text: byCode.get(code) ?? "" });
    }
    return out;
  };
  return {
    resourceName: name,
    bytesPerCode: 2,
    composite: true,
    complete: true,
    source: "to-unicode",
    codes,
    decode: (bytes) =>
      codes(bytes)
        .map((code) => code.text)
        .join(""),
    encode: (text) => {
      const out: number[] = [];
      for (const ch of text) {
        const code = byChar.get(ch);
        if (code === undefined) return null;
        out.push(code >> 8, code & 0xff);
      }
      return Uint8Array.from(out);
    },
  };
}

/** WinAnsi, near enough: the printable ASCII range, one byte each. */
const winAnsi = (text: string): Uint8Array | null =>
  /^[\x20-\x7e]*$/.test(text) ? latin1Bytes(text) : null;

const BOLD: TextStyle = { fontFamily: "Helvetica", bold: true };

type Setup = {
  content: string;
  fonts: [string, FontEncoding][];
  styles: TextStyleEdit[];
  edits?: Parameters<typeof rewriteContent>[0]["edits"];
  redactions?: Redaction[];
  withEncoder?: boolean;
};

function run(setup: Setup) {
  const outcome = rewriteContent({
    streams: [
      { id: "page", content: latin1Bytes(setup.content), fonts: new Map(setup.fonts) },
    ],
    edits: setup.edits ?? [],
    styles: setup.styles,
    redactions: setup.redactions ?? [],
    fallbackFontName: "Fb",
    encodeFallback: winAnsi,
    resolveFont: (family, bold) => (family === "Helvetica" && bold ? "HB" : null),
    ...(setup.withEncoder === false ? {} : { encoderFor: () => winAnsi }),
  });
  expect(outcome.ok).toBe(true);
  if (!outcome.ok) throw new Error(outcome.failure.reason);
  return {
    out: latin1(outcome.streams.get("page") ?? new Uint8Array()),
    unresolved: outcome.stylesUnresolved,
  };
}

const style = (
  text: string,
  base: TextStyle,
  spans: TextStyleEdit["spans"] = undefined,
  runId = "r0:0"
): TextStyleEdit => ({
  runId: runId as TextRunId,
  text,
  style: base,
  ...(spans ? { spans } : {}),
});

describe("one word styled inside a kerned line", () => {
  const LINE = "BT /F3 12 Tf 0 0 1 rg [(Lor)17(em)-35( )-20(ipsum)] TJ ET";
  const fonts: [string, FontEncoding][] = [["F3", fontOf("F3", "Loremipsu ")]];

  it("cuts the line where the style changes and keeps every code and kerning number", () => {
    const { out } = run({
      content: LINE,
      fonts,
      styles: [style("Lorem ipsum", {}, [{ start: 6, end: 11, style: BOLD }])],
    });
    expect(out).toBe(
      "BT /F3 12 Tf 0 0 1 rg [(Lor) 17 (em) -35 ( ) -20] TJ /HB 12 Tf [(ipsum)] TJ /F3 12 Tf ET"
    );
  });

  it("puts back the colour the stream had after a coloured word", () => {
    const { out } = run({
      content: LINE,
      fonts,
      styles: [
        style("Lorem ipsum", {}, [{ start: 0, end: 5, style: { color: "#ff0000" } }]),
      ],
    });
    // A kerning number between two stretches ends the first: it moves the
    // pen before the next glyph either way, and nothing is shown in between.
    expect(out).toContain(
      "1 0 0 rg [(Lor) 17 (em) -35] TJ 0 0 1 rg [( ) -20 (ipsum)] TJ"
    );
  });

  it("sets the rest of the run in the run's own style, word by word", () => {
    // The run is 14pt throughout; one word is bold as well.
    const { out } = run({
      content: LINE,
      fonts,
      styles: [style("Lorem ipsum", { size: 14 }, [{ start: 6, end: 11, style: BOLD }])],
    });
    expect(out).toContain("/F3 14 Tf [(Lor) 17 (em) -35 ( ) -20] TJ /F3 12 Tf");
    expect(out).toContain("/HB 14 Tf [(ipsum)] TJ /F3 12 Tf");
  });
});

describe("a plain show operator", () => {
  it("splits into shows that advance exactly as the one did", () => {
    const { out } = run({
      content: "BT /F3 12 Tf 72 700 Td (Lorem ipsum dolor) Tj ET",
      fonts: [["F3", fontOf("F3", "Loremipsudl ")]],
      styles: [
        style("Lorem ipsum dolor", {}, [
          { start: 6, end: 11, style: { color: "#ff0000" } },
        ]),
      ],
    });
    expect(out).toBe(
      "BT /F3 12 Tf 72 700 Td [(Lorem )] TJ 1 0 0 rg [(ipsum)] TJ 0 g [( dolor)] TJ ET"
    );
  });

  it("styles across two operators the reader saw as one run", () => {
    // pdf.js reports "TAX INVOICE"; the stream never wrote the space.
    const { out } = run({
      content: "BT /F3 12 Tf 72 700 Td (TAX) Tj 40 0 Td (INVOICE) Tj ET",
      fonts: [["F3", fontOf("F3", "TAXINVOCE")]],
      styles: [
        style("TAX INVOICE", {}, [{ start: 4, end: 11, style: { color: "#ff0000" } }]),
      ],
    });
    expect(out).toContain("[(TAX)] TJ 40 0 Td 1 0 0 rg [(INVOICE)] TJ 0 g");
  });
});

/*
 * The defect this also fixes. Bold used to write `/HB Tf` in front of the
 * document's own codes; on an Identity-H font those are glyph numbers, and
 * Helvetica read <0035> as "5". The characters are now encoded for the face
 * they are shown in.
 */
describe("a change of face on a font with its own numbering", () => {
  const RESULTS = "BT /F1 12 Tf 72 700 Td <0030003100320033> Tj ET";
  const fonts: [string, FontEncoding][] = [["F1", identityFont("F1", "Resu")]];

  it("re-encodes the characters for the new face", () => {
    const { out } = run({ content: RESULTS, fonts, styles: [style("Resu", BOLD)] });
    expect(out).toBe("BT /F1 12 Tf 72 700 Td /HB 12 Tf [(Resu)] TJ /F1 12 Tf ET");
  });

  it("keeps the old bracket when the caller cannot say how to encode", () => {
    const { out } = run({
      content: RESULTS,
      fonts,
      styles: [style("Resu", BOLD)],
      withEncoder: false,
    });
    expect(out).toContain("<0030003100320033> Tj");
  });

  it("leaves a WinAnsi document's codes byte-identical: nothing needed re-encoding", () => {
    const { out } = run({
      content: "BT /F3 12 Tf (Lorem) Tj ET",
      fonts: [["F3", fontOf("F3", "Lorem")]],
      styles: [style("Lorem", BOLD)],
    });
    expect(out).toBe("BT /F3 12 Tf /HB 12 Tf (Lorem) Tj /F3 12 Tf ET");
  });
});

describe("a face that cannot show every character", () => {
  it("keeps the stretch in its own face and says so, rather than garbling it", () => {
    const { out, unresolved } = run({
      content: "BT /F1 12 Tf <00300031> Tj ET",
      fonts: [["F1", identityFont("F1", "Ωx")]],
      styles: [style("Ωx", BOLD)],
    });
    expect(out).toContain("(\x00\x30\x00\x31)");
    expect(out).not.toContain("/HB");
    expect(unresolved).toEqual(["r0:0"]);
  });
});

describe("styles on re-worded text", () => {
  const LINE = "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lorem ipsum)] TJ ET";
  const fonts: [string, FontEncoding][] = [["F3", fontOf("F3", "Loremipsudlk ")]];

  it("sets the replacement stretch by stretch", () => {
    const { out } = run({
      content: LINE,
      fonts,
      edits: [
        { runId: "r0:0" as TextRunId, before: "Lorem ipsum", after: "Lorem dolor" },
      ],
      styles: [style("Lorem ipsum", {}, [{ start: 6, end: 11, style: BOLD }])],
    });
    expect(out).toBe(
      "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lorem )] TJ /HB 12 Tf [(dolor)] TJ /F3 12 Tf ET"
    );
  });

  it("keeps a justified line's word gap where the style changes", () => {
    const { out } = run({
      content: LINE,
      fonts,
      edits: [
        {
          runId: "r0:0" as TextRunId,
          before: "Lorem ipsum",
          after: "Lorem dolor",
          layout: { leadingEm: 1.25, spaceAdjustEm: [0.1] },
        },
      ],
      styles: [style("Lorem ipsum", {}, [{ start: 6, end: 11, style: BOLD }])],
    });
    expect(out).toBe(
      "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lorem )-100] TJ /HB 12 Tf [(dolor)] TJ /F3 12 Tf ET"
    );
  });

  it("leaves a redaction out of a re-worded line set in parts", () => {
    const { out } = run({
      content: LINE,
      fonts,
      edits: [
        { runId: "r0:0" as TextRunId, before: "Lorem ipsum", after: "Lorem ipsum dolor" },
      ],
      styles: [style("Lorem ipsum", {}, [{ start: 12, end: 17, style: BOLD }])],
      redactions: [
        {
          id: "red-1" as Redaction["id"],
          targetRunIds: ["r0:0" as TextRunId],
          targetText: ["ipsum"],
          region: { x: 0, y: 0, width: 10, height: 10 },
          markColor: "#000000",
        } as Redaction,
      ],
    });
    expect(out).not.toContain("ipsum");
    expect(out).toBe(
      "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lorem  )] TJ /HB 12 Tf [(dolor)] TJ /F3 12 Tf ET"
    );
  });

  it("styles a line a re-flow added, in its own text object", () => {
    const { out } = run({
      content: LINE,
      fonts,
      edits: [
        {
          runId: "r0:0" as TextRunId,
          before: "Lorem ipsum",
          after: "Lorem dolor\nkid",
          layout: { leadingEm: 1.25, spaceAdjustEm: [0, 0] },
        },
      ],
      styles: [style("Lorem ipsum", {}, [{ start: 12, end: 15, style: BOLD }])],
    });
    expect(out).toContain("[(Lorem dolor)] TJ ET");
    expect(out).toContain("1 0 0 1 72 685 Tm /HB 12 Tf [(kid)] TJ /F3 12 Tf ET");
  });
});

describe("aligning a run with the page text", () => {
  it("matches a space in the run to none, or to several, in the page", () => {
    expect(alignRun("TAX INVOICE", "xTAXINVOICEy", 1, 11)).toEqual([
      1, 2, 3, -1, 4, 5, 6, 7, 8, 9, 10,
    ]);
    expect(alignRun("a b", "a   b", 0, 5)).toEqual([0, 1, 4]);
  });
});
