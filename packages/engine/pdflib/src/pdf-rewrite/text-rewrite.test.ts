import type { Redaction, TextRunId, TextStyle } from "./model";
import { type FontEncoding, latin1Bytes } from "../pdf-syntax";
import { describe, expect, it } from "vitest";
import { rewriteContent } from "./text-rewrite";

/**
 * The rewriter against a kerned line.
 *
 * Real producers rarely write `(Lorem ipsum) Tj`. They write
 * `[(Lor)17(em)-91( )-35(ipsum)] TJ`: every word its own operand with a
 * kerning number between, and the whole line one instruction. pdf.js reports
 * that as one run, the editor edits it as one line, and the rewriter has to
 * put one string back into a dozen operands.
 */

/** A one-byte font that can show exactly the characters given, no more. */
function fontOf(name: string, alphabet: string): FontEncoding {
  const map = new Map<number, string>();
  for (const ch of alphabet) map.set(ch.charCodeAt(0), ch);
  return {
    resourceName: name,
    bytesPerCode: 1,
    composite: true,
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

const latin1 = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => String.fromCharCode(b)).join("");

const rewrite = (
  content: string,
  before: string,
  after: string,
  alphabet: string,
  layout?: { leadingEm: number; spaceAdjustEm: number[] }
) =>
  rewriteContent({
    streams: [
      {
        id: "page",
        content: latin1Bytes(content),
        fonts: new Map([["F3", fontOf("F3", alphabet)]]),
      },
    ],
    edits: [{ runId: "r0:4" as TextRunId, before, after, ...(layout ? { layout } : {}) }],
    redactions: [],
    fallbackFontName: "Fb",
    encodeFallback: (text) => latin1Bytes(text),
  });

describe("rewriting a kerned TJ line", () => {
  const LINE = "BT /F3 12 Tf [(Lor)17(em)-91( )-35(ipsum)] TJ ET";
  // The document's font carries only the glyphs the document uses. No "k".
  const ALPHABET = "Loremipsumdolr ";

  it("writes a replacement the font can encode as one string over the operands it covers", () => {
    const outcome = rewrite(LINE, "Lorem ipsum", "Lorem dolor", ALPHABET);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    // The kerning numbers between the replaced words go with them: left in
    // place they were justification for text that no longer exists.
    expect(out).toBe("BT /F3 12 Tf [(Lorem dolor)] TJ ET");
    expect(outcome.fallbackFontsUsed).toEqual([]);
  });

  it("keeps the kerning outside the change when one word is replaced", () => {
    const outcome = rewrite(LINE, "ipsum", "dolor", ALPHABET);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe("BT /F3 12 Tf [(Lor)17(em)-91( )-35(dolor)] TJ ET");
  });

  /**
   * The regression. With "k" missing from the font, a fallback face is the
   * only way to show the replacement. That used to be refused for any
   * instruction with more than one operand — which is every kerned line — so
   * the export dropped the edit.
   */
  it("switches only the characters the font lacks to the fallback face", () => {
    const outcome = rewrite(LINE, "Lorem ipsum", "Lorem k ipsum", ALPHABET);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    // The line stays in its own face; one "k" is shown in the fallback and the
    // face is switched back so the rest of the page is untouched.
    expect(out).toBe(
      "BT /F3 12 Tf (Lorem ) Tj /Fb 12 Tf (k) Tj /F3 12 Tf ( ipsum) Tj ET"
    );
    expect(outcome.fallbackFontsUsed).toEqual(["Fb"]);
    expect(outcome.applied[0]?.usedFallbackFont).toBe(true);
  });

  it("restores the document's face after a fallback at the end of a line", () => {
    const outcome = rewrite(LINE, "Lorem ipsum", "Lorem ipsumk", ALPHABET);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe("BT /F3 12 Tf (Lorem ipsum) Tj /Fb 12 Tf (k) Tj /F3 12 Tf ET");
  });

  it("fails honestly when neither face can show a character", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(LINE),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [
        { runId: "r0:4" as TextRunId, before: "Lorem ipsum", after: "Lorem \u03a9" },
      ],
      redactions: [],
      fallbackFontName: "Fb",
      // WinAnsi: nothing above 0xFF.
      encodeFallback: (text) =>
        [...text].some((c) => c.charCodeAt(0) > 0xff) ? null : latin1Bytes(text),
    });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.failure.reason).toMatch(/no glyph in the original or the fallback/);
  });

  // Producers pad the last operand of a line with a space — `(mi. )` — that
  // the reader does not report as part of the run. The match therefore ends
  // one character before the instruction does, and that must not count as
  // "text the user did not touch".
  it("tolerates trailing whitespace the reader did not report", () => {
    const padded = "BT /F3 12 Tf [(Lor)17(em)-91( )-35(ipsum )] TJ ET";
    const outcome = rewrite(padded, "Lorem ipsum", "Lorem k ipsum", ALPHABET);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe(
      "BT /F3 12 Tf (Lorem ) Tj /Fb 12 Tf (k) Tj /F3 12 Tf ( ipsum ) Tj ET"
    );
  });

  /**
   * The case that used to be refused outright: a fallback glyph needed for
   * one word of a kerned line. The words nobody touched are carried over as
   * their own `TJ`, kerning and all; only the edited word is re-set, and only
   * its missing character changes face.
   */
  it("switches face for one word inside a kerned line and keeps the rest verbatim", () => {
    const outcome = rewrite(LINE, "ipsum", "kip", ALPHABET);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe(
      "BT /F3 12 Tf [(Lor)17(em)-91( )-35] TJ /Fb 12 Tf (k) Tj /F3 12 Tf (ip) Tj ET"
    );
    expect(outcome.applied[0]?.usedFallbackFont).toBe(true);
  });

  // Two runs of one line edited in one go — a change that crossed a word
  // boundary arrives as two edits. They must land in the same instruction
  // without treading on each other, whichever of them needs the fallback.
  it("applies two edits to one instruction, one of them needing the fallback", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(LINE),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [
        { runId: "r0:1" as TextRunId, before: "Lorem", after: "dolor" },
        { runId: "r0:2" as TextRunId, before: "ipsum", after: "kip" },
      ],
      redactions: [],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe(
      "BT /F3 12 Tf (dolor) Tj [-91( )-35] TJ /Fb 12 Tf (k) Tj /F3 12 Tf (ip) Tj ET"
    );
    expect(outcome.applied.map((edit) => edit.usedFallbackFont)).toEqual([false, true]);
  });

  // Editing a line twice leaves two edits in the log, the second covering
  // the first. The file has to honour the later, wider one and not refuse the
  // page because the two overlap.
  it("lets a later edit that covers an earlier one supersede it", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(LINE),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [
        { runId: "r0:2" as TextRunId, before: "ipsum", after: "dolor" },
        { runId: "r0:1" as TextRunId, before: "Lorem ipsum", after: "Lorem dolor sum" },
      ],
      redactions: [],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe("BT /F3 12 Tf [(Lorem dolor sum)] TJ ET");
  });

  it("empties the operands a redaction covers and nothing else", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(LINE),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [],
      redactions: [
        {
          id: "red-1" as Redaction["id"],
          targetRunIds: ["r0:2" as TextRunId],
          targetText: ["ipsum"],
          region: { x: 0, y: 0, width: 10, height: 10 },
          markColor: "#000000",
        } as Redaction,
      ],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe("BT /F3 12 Tf [(Lor)17(em)-91( )-35()] TJ ET");
  });
});

/**
 * A redaction on a line that something else also changed.
 *
 * Both name the same operand, and whatever writes it back has to leave the
 * redacted characters out. Writing one change back over the other is how the
 * redacted text used to come back: an edit's copy of the line "covered" the
 * redaction and replaced it, and of two redactions in one operand only the
 * last was kept. Export's proof caught that and refused the file; compressing
 * and converting did not check, and shipped it.
 */
describe("redacting a line that was also changed", () => {
  const LINE = "BT /F3 12 Tf (Invoice 12345 for ACME) Tj ET";
  const ALPHABET = "Invoice12345forACMEcm ";
  const redaction = (id: string, text: string): Redaction =>
    ({
      id: id as Redaction["id"],
      targetRunIds: ["r0:0" as TextRunId],
      targetText: [text],
      region: { x: 0, y: 0, width: 10, height: 10 },
      markColor: "#000000",
    }) as Redaction;
  const shown = (
    edits: Parameters<typeof rewriteContent>[0]["edits"],
    redactions: Redaction[],
    content = LINE
  ): string => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(content),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits,
      redactions,
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    if (!outcome.ok) throw new Error(outcome.failure.reason);
    return latin1(outcome.streams.get("page") ?? new Uint8Array());
  };

  it("keeps the redacted words out when an edit writes the line back with them in", () => {
    // The paragraph editor re-words a line from its runs, so the redacted
    // number is in the edit's replacement too.
    const out = shown(
      [
        {
          runId: "r0:0" as TextRunId,
          before: "Invoice 12345 for ACME",
          after: "Invoice 12345 for Acme",
        },
      ],
      [redaction("red-1", "12345")]
    );
    expect(out).toBe("BT /F3 12 Tf (Invoice  for Acme) Tj ET");
  });

  it("removes a redaction from the part of an operand an edit left alone", () => {
    const out = shown(
      [{ runId: "r0:0" as TextRunId, before: "ACME", after: "Acme" }],
      [redaction("red-1", "12345")]
    );
    expect(out).toBe("BT /F3 12 Tf (Invoice  for Acme) Tj ET");
  });

  it("removes two redactions from one operand, not only the last", () => {
    const out = shown([], [redaction("red-1", "12345"), redaction("red-2", "ACME")]);
    expect(out).toBe("BT /F3 12 Tf (Invoice  for ) Tj ET");
  });

  it("removes a redaction the rest of the line still spells after the cut", () => {
    // Taking "12" out of "1122" leaves "12" again.
    const out = shown([], [redaction("red-1", "12")], "BT /F3 12 Tf (for 1122) Tj ET");
    expect(out).toBe("BT /F3 12 Tf (for ) Tj ET");
  });

  it("refuses two edits that overlap, rather than keep one silently", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes("BT /F3 12 Tf [(Invoice)-20( 12345)-20( for)] TJ ET"),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [
        { runId: "r0:0" as TextRunId, before: "Invoice 12345", after: "Invoice 1" },
        { runId: "r0:1" as TextRunId, before: "12345 for", after: "2 for" },
      ],
      redactions: [],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(false);
  });
});

/**
 * Re-flow: an edit that re-justifies its line, or needs more lines than the
 * paragraph had. The words are the editor's business; putting them where a
 * PDF can show them is this.
 */
describe("laying a replacement out", () => {
  const ALPHABET = "Loremipsudolr ";

  it("writes the word-gap adjustment between the words of a re-justified line", () => {
    const outcome = rewrite(
      "BT /F3 12 Tf [(Lor)17(em)-91( )-35(ipsum)] TJ ET",
      "Lorem ipsum",
      "Lorem dolor",
      ALPHABET,
      { leadingEm: 1.25, spaceAdjustEm: [0.25] }
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    // -250: a quarter em to the right at every gap.
    expect(out).toBe("BT /F3 12 Tf [(Lorem )-250(dolor)] TJ ET");
  });

  it("turns a plain Tj into a TJ when it has to hold adjustments", () => {
    const outcome = rewrite(
      "BT /F3 12 Tf (Lorem ipsum) Tj ET",
      "Lorem ipsum",
      "Lorem dolor",
      ALPHABET,
      {
        leadingEm: 1.25,
        spaceAdjustEm: [0.1],
      }
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe("BT /F3 12 Tf [(Lorem )-100(dolor)] TJ ET");
  });

  /**
   * A line that no longer fits is followed by a new one, in its own text
   * object after this one, positioned from this line's matrix stepped down by
   * the pitch. Font and size are set explicitly so the state at `ET` — which
   * some later instruction may have changed — cannot leak in.
   */
  it("adds the lines a paragraph grew by, under the line they follow", () => {
    const outcome = rewrite(
      "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lor)17(em)-91( )-35(ipsum)] TJ ET Q",
      "Lorem ipsum",
      "Lorem dolor\nsum",
      ALPHABET,
      { leadingEm: 1.25, spaceAdjustEm: [0, 0] }
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    // Tf 12 with an unscaled matrix: a pitch of 1.25 em is 15 text units.
    expect(out).toBe(
      "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lorem dolor)] TJ ET\n" +
        "q BT /F3 12 Tf 1 0 0 1 72 685 Tm [(sum)] TJ ET Q Q"
    );
  });

  // macOS Quartz: Tf 1 with the size in the matrix, and a flipped y axis
  // under a flipped CTM. The pitch is still "down the page".
  it("steps down the page whichever way the producer's matrix points", () => {
    const outcome = rewrite(
      "q 1 0 0 -1 0 792 cm BT 12 0 0 -12 72 163 Tm /F3 1 Tf [(Lor)17(em)-91( )-35(ipsum)] TJ ET Q",
      "Lorem ipsum",
      "Lorem dolor\nsum\ndolor",
      ALPHABET,
      { leadingEm: 1.25, spaceAdjustEm: [0, 0, 0] }
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe(
      "q 1 0 0 -1 0 792 cm BT 12 0 0 -12 72 163 Tm /F3 1 Tf [(Lorem dolor)] TJ ET\n" +
        "q BT /F3 1 Tf 12 0 0 -12 72 178 Tm [(sum)] TJ 0 -1.25 Td [(dolor)] TJ ET Q Q"
    );
  });

  it("sets a new line in the fallback face when the document's cannot show it", () => {
    const outcome = rewrite(
      "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lor)17(em)-91( )-35(ipsum)] TJ ET",
      "Lorem ipsum",
      "Lorem dolor\nkip",
      ALPHABET,
      { leadingEm: 1.25, spaceAdjustEm: [0, 0] }
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe(
      "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lorem dolor)] TJ ET\n" +
        "q BT /F3 12 Tf 1 0 0 1 72 685 Tm /Fb 12 Tf (k) Tj /F3 12 Tf (ip) Tj ET Q"
    );
    expect(outcome.fallbackFontsUsed).toEqual(["Fb"]);
  });

  /*
   * A re-worded paragraph set red at 18pt. The bracket around its first line
   * makes that line red and 18pt; the line the re-flow added used to come out
   * black at 12pt, a 12pt pitch below it.
   */
  it("sets a new line in the style of the run it continues", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(
            "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lor)17(em)-91( )-35(ipsum)] TJ ET"
          ),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [
        {
          runId: "r0:0" as TextRunId,
          before: "Lorem ipsum",
          after: "Lorem dolor\nsum",
          layout: { leadingEm: 1.25, spaceAdjustEm: [0, 0] },
        },
      ],
      styles: [
        {
          runId: "r0:0" as TextRunId,
          text: "Lorem ipsum",
          style: { color: "#ff0000", size: 18, offsetX: 6 },
        },
      ],
      redactions: [],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    // 1.25 em of 18pt is a 22.5pt pitch, and the line is indented as the
    // one it continues.
    expect(out).toContain(
      "q BT /F3 12 Tf 1 0 0 1 78 677.5 Tm /F3 18 Tf 1 0 0 rg [(sum)] TJ ET Q"
    );
  });

  // A paragraph dragged down the page: the line a re-flow added used to stay
  // where the paragraph had been.
  it("starts a new line where the paragraph it continues was moved to", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(
            "BT /F3 12 Tf 1 0 0 1 72 700 Tm [(Lor)17(em)-91( )-35(ipsum)] TJ ET"
          ),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [
        {
          runId: "r0:0" as TextRunId,
          before: "Lorem ipsum",
          after: "Lorem dolor\nsum",
          layout: { leadingEm: 1.25, spaceAdjustEm: [0, 0] },
        },
      ],
      styles: [
        {
          runId: "r0:0" as TextRunId,
          text: "Lorem ipsum",
          style: { offsetX: 100, offsetY: -200 },
        },
      ],
      redactions: [],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    // 700 − 200, then one 15pt pitch (1.25 em of 12pt) below.
    expect(out).toContain("q BT /F3 12 Tf 1 0 0 1 172 485 Tm [(sum)] TJ ET Q");
  });
});

describe("restyling a run without touching its glyphs", () => {
  const LINE = "BT /F3 12 Tf 0 0 1 rg [(Lor)17(em)-35( )-20(ipsum)] TJ ET";
  const ALPHABET = "Loremipsumdolr ";

  const restyle = (style: TextStyle, resolve?: () => string | null) =>
    rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(LINE),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [],
      styles: [{ runId: "r0:0" as TextRunId, text: "Lorem ipsum", style }],
      redactions: [],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
      ...(resolve ? { resolveFont: resolve } : {}),
    });

  const outputOf = (outcome: ReturnType<typeof rewriteContent>) => {
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) throw new Error("rewrite failed");
    return latin1(outcome.streams.get("page") ?? new Uint8Array());
  };

  /*
   * The glyphs are the point. A restyle must leave the show operator and all
   * its kerning byte-identical — it is a change of how the text is set, not of
   * what it says, and the moment it starts re-encoding strings it can lose
   * exactly the kerning the rest of this package works to preserve.
   */
  it("leaves the show operator and its kerning untouched", () => {
    const out = outputOf(restyle({ size: 18 }));
    expect(out).toContain("[(Lor)17(em)-35( )-20(ipsum)] TJ");
  });

  it("sets the new size before the run and puts the old one back after", () => {
    const out = outputOf(restyle({ size: 18 }));
    expect(out).toContain("/F3 18 Tf [(Lor)");
    expect(out).toContain("TJ /F3 12 Tf");
  });

  /*
   * The restore is the load-bearing half. `q`/`Q` cannot be used between BT
   * and ET, so the only way to stop a colour change running on through the
   * rest of the page is to write the previous value back explicitly — and the
   * previous value has to be the one the stream actually had, not an assumed
   * black.
   */
  it("restores the fill colour the stream had, not a presumed black", () => {
    const out = outputOf(restyle({ color: "#ff0000" }));
    expect(out).toContain("1 0 0 rg [(Lor)");
    expect(out).toContain("TJ 0 0 1 rg");
  });

  /*
   * A fill set in a named colour space. Its operands mean nothing without the
   * space: written back after the restyle's `rg` on their own, four CMYK
   * numbers went to DeviceRGB — invalid, and the rest of the object
   * miscoloured. The space is named again first; a pattern keeps its name.
   */
  it("restores a fill in its own colour space", () => {
    const inSpace = (content: string) =>
      outputOf(
        rewriteContent({
          streams: [
            {
              id: "page",
              content: latin1Bytes(content),
              fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
            },
          ],
          edits: [],
          styles: [
            {
              runId: "r0:0" as TextRunId,
              text: "Lorem ipsum",
              style: { color: "#ff0000" },
            },
          ],
          redactions: [],
          fallbackFontName: "Fb",
          encodeFallback: (text) => latin1Bytes(text),
        })
      );
    expect(inSpace("BT /F3 12 Tf /CS0 cs 0 0 0 1 scn [(Lorem ipsum)] TJ ET")).toContain(
      "TJ /CS0 cs 0 0 0 1 scn ET"
    );
    expect(
      inSpace("BT /F3 12 Tf /Pattern cs /P#301 scn [(Lorem ipsum)] TJ ET")
    ).toContain("TJ /Pattern cs /P#301 scn ET");
    expect(inSpace("BT /F3 12 Tf /CS0 cs [(Lorem ipsum)] TJ ET")).toContain(
      "TJ /CS0 cs ET"
    );
  });

  it("writes letter spacing and baseline rise as their own operators", () => {
    const out = outputOf(
      rewriteContent({
        streams: [
          {
            id: "page",
            content: latin1Bytes(LINE),
            fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
          },
        ],
        edits: [],
        styles: [
          {
            runId: "r0:0" as TextRunId,
            text: "Lorem ipsum",
            style: { letterSpacing: 1.5, rise: 4 },
          },
        ],
        redactions: [],
        fallbackFontName: "Fb",
        encodeFallback: (text) => latin1Bytes(text),
      })
    );
    expect(out).toContain("1.5 Tc");
    expect(out).toContain("4 Ts");
    // Both restored: character spacing persists across text objects.
    expect(out).toContain("0 Tc");
    expect(out).toContain("0 Ts");
  });

  /*
   * Alignment, indent and line height all arrive here as an offset, because a
   * PDF has no paragraph to hold them — `edit-surface` turns each of the three
   * into "move this line's origin by so much" and this is where that becomes a
   * file. Untested, the three controls that depend on it can all fail together
   * and silently, which is exactly how they did.
   */
  /*
   * Horizontal: a `TJ` of numbers alone, then its opposite. At 12pt, an 18pt
   * shift is 1500 thousandths of the size; the negative number moves right.
   * Vertical: the baseline rise, which moves glyphs and nothing else.
   */
  it("moves a run's glyphs without moving the text matrix", () => {
    const out = outputOf(restyle({ offsetX: 18, offsetY: -6 }));
    expect(out).toContain(
      "-6 Ts [-1500] TJ [(Lor)17(em)-35( )-20(ipsum)] TJ [1500] TJ 0 Ts"
    );
    expect(out).not.toContain("Td");
  });

  it("writes no Td when the line does not move", () => {
    const out = outputOf(restyle({ offsetX: 0, offsetY: 0, color: "#ff0000" }));
    expect(out).not.toContain("Td");
  });

  it("keeps the document's own face when no substitute can be supplied", () => {
    // `resolveFont` returning null is the honest answer when the caller has no
    // such font. Substituting something nobody chose would be worse.
    const out = outputOf(restyle({ size: 14 }, () => null));
    expect(out).toContain("/F3 14 Tf");
    expect(out).not.toContain("/Fb");
  });

  it("reports a run it cannot find rather than failing the whole page", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(LINE),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [],
      styles: [
        { runId: "r0:9" as TextRunId, text: "nowhere on this page", style: { size: 9 } },
      ],
      redactions: [],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.stylesUnresolved).toEqual(["r0:9"]);
  });
});

/*
 * Scaled text matrices.
 *
 * macOS Quartz writes every line as `12 0 0 -12 x y Tm /F 1 Tf` under a
 * `1 0 0 -1 0 792 cm` flip: the size lives in the matrix and `Tf` is 1. Every
 * restyle is asked for in points, and the operators take text-space units, so
 * a value written straight through came out twelve times too large — an 18pt
 * size rendered at 216pt, 2pt of letter spacing at 24pt per glyph.
 */
describe("restyling text whose matrix carries the size", () => {
  const QUARTZ =
    "q 1 0 0 -1 0 792 cm BT 12 0 0 -12 72 163 Tm /F3 1 Tf [(Lor)17(em)-35( )-20(ipsum)] TJ ET Q";
  const ALPHABET = "Loremipsumdolr ";

  const restyle = (style: TextStyle) => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(QUARTZ),
          fonts: new Map([["F3", fontOf("F3", ALPHABET)]]),
        },
      ],
      edits: [],
      styles: [{ runId: "r0:0" as TextRunId, text: "Lorem ipsum", style }],
      redactions: [],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) throw new Error("rewrite failed");
    return latin1(outcome.streams.get("page") ?? new Uint8Array());
  };

  it("writes a point size as the Tf operand the matrix expects", () => {
    // 18pt under a 12x matrix is Tf 1.5, and it goes back to 1 afterwards.
    const out = restyle({ size: 18 });
    expect(out).toContain("/F3 1.5 Tf [(Lor)");
    expect(out).toContain("TJ /F3 1 Tf");
  });

  it("writes letter spacing and rise in text-space units", () => {
    const out = restyle({ letterSpacing: 2, rise: 4 });
    expect(out).toContain("0.1667 Tc");
    expect(out).toContain("0.3333 Ts");
  });

  it("shifts a line by points, whatever the matrix", () => {
    // 18pt right is 1.5 text units; with Tf 1 that is 1500 thousandths.
    const out = restyle({ offsetX: 18 });
    expect(out).toContain("[-1500] TJ [(Lor)");
    expect(out).toContain("TJ [1500] TJ");
  });
});

/*
 * A line drawn by more than one operator — a word in another font, say.
 *
 * The offset used to be `Td` before the first operator and its negation
 * after. Resetting the line matrix discards the first operator's advance, so
 * the second operator started back at the margin and printed over the first.
 * With every run on the line carrying the shift and each operator bracketed by
 * a matrix-neutral `TJ`, the chain between the two operators is untouched.
 */
describe("shifting a line drawn by several operators", () => {
  const LINE = "BT /F3 12 Tf 1 0 0 1 72 700 Tm (Lorem ) Tj /F4 12 Tf (ipsum) Tj ET";

  it("keeps the second operator after the first", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(LINE),
          fonts: new Map([
            ["F3", fontOf("F3", "Loremipsum ")],
            ["F4", fontOf("F4", "Loremipsum ")],
          ]),
        },
      ],
      edits: [],
      styles: [
        { runId: "r0:0" as TextRunId, text: "Lorem ", style: { offsetX: 18 } },
        { runId: "r0:1" as TextRunId, text: "ipsum", style: { offsetX: 18 } },
      ],
      redactions: [],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toBe(
      "BT /F3 12 Tf 1 0 0 1 72 700 Tm [-1500] TJ (Lorem ) Tj [1500] TJ " +
        "/F4 12 Tf [-1500] TJ (ipsum) Tj [1500] TJ ET"
    );
    // Nothing that resets the line matrix between the two shows.
    expect(out).not.toContain("Td");
  });
});

describe("a redaction's line", () => {
  const ALPHA = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ ,.";
  /** A one-byte font whose every glyph is half an em wide. */
  const measured = (extra: Partial<FontEncoding> = {}): FontEncoding => ({
    ...fontOf("F1", ALPHA),
    composite: false,
    codes: (bytes) =>
      Array.from(bytes, (b, i) => ({
        start: i,
        end: i + 1,
        text: String.fromCharCode(b),
      })),
    advance: (bytes) => bytes.length * 500,
    ...extra,
  });
  const redaction = (text: string, region: Redaction["region"]): Redaction =>
    ({
      id: `rd-${text}-${region.y}` as Redaction["id"],
      targetRunIds: ["r0:0" as TextRunId],
      targetText: [text],
      region,
      markColor: "#000000",
    }) as Redaction;
  const line = (y: number, height = 12) => ({ x: 0, y, width: 600, height });
  const run = (
    streams: {
      id: string;
      content: string;
      matrix?: [number, number, number, number, number, number];
      aliases?: string[];
    }[],
    redactions: Redaction[],
    edits: Parameters<typeof rewriteContent>[0]["edits"] = [],
    font: FontEncoding = fontOf("F1", ALPHA)
  ): Record<string, string> => {
    const outcome = rewriteContent({
      streams: streams.map((stream) => ({
        id: stream.id,
        content: latin1Bytes(stream.content),
        fonts: new Map([["F1", font]]),
        ...(stream.matrix ? { matrix: stream.matrix } : {}),
        ...(stream.aliases ? { aliases: stream.aliases } : {}),
      })),
      edits,
      redactions,
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    if (!outcome.ok)
      throw new Error(`${outcome.failure.reason} ${outcome.failure.detail ?? ""}`);
    return Object.fromEntries(
      streams.map((stream) => [
        stream.id,
        latin1(outcome.streams.get(stream.id) ?? latin1Bytes(stream.content)),
      ])
    );
  };
  const page = (content: string) => [{ id: "page", content }];

  // Every redacted string was kept out of every group on the page, so an
  // edit to another line lost the name there too, with no mark over it.
  it("lets an edit on another line keep the words a redaction took from this one", () => {
    const out = run(
      page(
        "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Contact John Smith) Tj ET\n" +
          "BT /F1 12 Tf 1 0 0 1 72 600 Tm (Signed John Smith) Tj ET"
      ),
      [redaction("John Smith", line(700))],
      [{ runId: "r0:1" as TextRunId, before: "Signed", after: "Signed by" }]
    );
    expect(out.page).toContain("(Contact ) Tj");
    expect(out.page).toContain("(Signed by John Smith) Tj");
  });

  /*
   * The paragraph editor re-words a whole paragraph: deleting a word before a
   * redacted one re-flows the redacted word onto the line above, as new text
   * there. It was written back into the file, with the proof — reading only
   * the marked line — passing it.
   */
  it("keeps a redacted word out of the line a paragraph edit re-flows it onto", () => {
    const out = run(
      page(
        "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Alpha beta gamma) Tj ET\n" +
          "BT /F1 12 Tf 1 0 0 1 72 686 Tm (kafo delta epsilon) Tj ET"
      ),
      [redaction("kafo", line(686))],
      [
        {
          runId: "r0:0" as TextRunId,
          before: "Alpha beta gamma",
          after: "Alpha beta kafo",
        },
        {
          runId: "r0:1" as TextRunId,
          before: "kafo delta epsilon",
          after: "delta epsilon",
        },
      ]
    );
    expect(out.page).not.toContain("kafo");
    expect(out.page).toContain("Alpha beta");
    expect(out.page).toContain("delta epsilon");
  });

  // An edit's replacement is written into its first operand and the rest
  // are emptied: counted operand by operand, the name looked added, and went
  // from a line nobody had marked.
  it("counts an edited line's copies across all of its operators", () => {
    const out = run(
      page(
        "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Contact John Smith) Tj ET\n" +
          "BT /F1 12 Tf 1 0 0 1 72 600 Tm (Signed ) Tj (John Smith) Tj ET"
      ),
      [redaction("John Smith", line(700))],
      [
        {
          runId: "r0:1" as TextRunId,
          before: "Signed John Smith",
          after: "Signed by John Smith",
        },
      ]
    );
    expect(out.page).toContain("(Contact ) Tj");
    expect(out.page).toContain("Signed by John Smith");
  });

  it("leaves a copy an edited line already had", () => {
    const out = run(
      page(
        "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Alpha kafo gamma) Tj ET\n" +
          "BT /F1 12 Tf 1 0 0 1 72 686 Tm (kafo delta epsilon) Tj ET"
      ),
      [redaction("kafo", line(686))],
      [
        {
          runId: "r0:0" as TextRunId,
          before: "Alpha kafo gamma",
          after: "Alpha kafo delta",
        },
      ]
    );
    expect(out.page).toContain("(Alpha kafo delta) Tj");
    expect(out.page).toContain("( delta epsilon) Tj");
  });

  it("takes each redaction's word from its own line only", () => {
    const out = run(
      page(
        "BT /F1 12 Tf 1 0 0 1 72 700 Tm (alpha kafo beta) Tj ET\n" +
          "BT /F1 12 Tf 1 0 0 1 72 600 Tm (gamma beta delta) Tj ET"
      ),
      [redaction("kafo", line(700)), redaction("beta", line(600))]
    );
    expect(out.page).toContain("(alpha  beta) Tj");
    expect(out.page).toContain("(gamma  delta) Tj");
  });

  // Only the baseline was tested against the box, so the box of a 24pt
  // heading reached the body line above it, and a table row's the row above.
  it("leaves the line above a heading, and the row above a row", () => {
    const heading = run(
      page(
        "BT /F1 10 Tf 1 0 0 1 72 722 Tm (Dear kafo team) Tj ET\n" +
          "BT /F1 24 Tf 1 0 0 1 72 700 Tm (kafo report) Tj ET"
      ),
      [redaction("kafo", line(700, 24))]
    );
    expect(heading.page).toContain("(Dear kafo team) Tj");
    expect(heading.page).toContain("( report) Tj");
    const rows = run(
      page(
        "BT /F1 10 Tf 1 0 0 1 72 711.5 Tm (row one kafo) Tj ET\n" +
          "BT /F1 10 Tf 1 0 0 1 72 700 Tm (row two kafo) Tj ET"
      ),
      [redaction("kafo", line(700, 10))]
    );
    expect(rows.page).toContain("(row one kafo) Tj");
    expect(rows.page).toContain("(row two ) Tj");
  });

  it("does not take a match that runs across two lines", () => {
    const out = run(
      page(
        "BT /F1 12 Tf 1 0 0 1 72 700 Tm (total ka) Tj ET\n" +
          "BT /F1 12 Tf 1 0 0 1 72 686 Tm (fo items, kafo) Tj ET"
      ),
      [redaction("kafo", line(686))]
    );
    expect(out.page).toContain("(total ka) Tj");
    expect(out.page).toContain("(fo items, ) Tj");
  });

  // The gap made these a rebuild, and a rebuilt quote operator was refused:
  // a redaction in a line drawn with one could not be exported at all.
  it("rebuilds the quote operators around a redacted word's room", () => {
    const single = run(
      page(
        "BT /F1 12 Tf 14 TL 1 0 0 1 72 700 Tm (first line) Tj (second kafo line) ' ET"
      ),
      [redaction("kafo", line(686))],
      [],
      measured()
    );
    expect(single.page).toContain("(first line) Tj T* [(second ) -2000 ( line)] TJ");
    const double = run(
      page('BT /F1 12 Tf 14 TL 1 0 0 1 72 700 Tm 3 0.5 (second kafo line) " ET'),
      [redaction("kafo", line(686))],
      [],
      measured()
    );
    // 0.5 of character spacing at 12pt is 41.6667 thousandths a glyph.
    expect(double.page).toContain("3 Tw 0.5 Tc T* [(second ) -2166.6667 ( line)] TJ");
  });

  it("keeps a removed space's word spacing in the gap", () => {
    const out = run(
      page("BT /F1 12 Tf 2 Tw 1 0 0 1 72 700 Tm (John Smith signed) Tj ET"),
      [redaction("John Smith", line(700))],
      [],
      measured()
    );
    // Ten half-em glyphs, and 2pt of word spacing for the one space.
    expect(out.page).toContain("[-5166.6667 ( signed)] TJ");
  });

  it("leaves no gap in vertical text, whose glyphs advance down the page", () => {
    const out = run(
      page("BT /F1 12 Tf 1 0 0 1 72 700 Tm (John Smith signed) Tj ET"),
      [redaction("John Smith", line(700))],
      [],
      measured({ vertical: true })
    );
    expect(out.page).toContain("( signed) Tj");
  });

  // A form's text is in its own space. Measured there it was nowhere near the
  // line it shows on, the marked copy was missed, and every copy went.
  it("places a form's text where the page draws it", () => {
    const out = run(
      [
        {
          id: "page",
          content:
            "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Other kafo text) Tj ET q 1 0 0 1 0 -60 cm /Fm0 Do Q",
        },
        {
          id: "page/Fm0",
          content: "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Alpha kafo beta) Tj ET",
        },
      ],
      [redaction("kafo", line(640))]
    );
    expect(out["page/Fm0"]).toContain("(Alpha  beta) Tj");
    expect(out.page).toContain("(Other kafo text) Tj");
  });

  it("applies a form's own matrix", () => {
    const out = run(
      [
        { id: "page", content: "/Fm0 Do" },
        {
          id: "page/Fm0",
          content:
            "BT /F1 12 Tf 1 0 0 1 72 700 Tm (up kafo) Tj ET BT /F1 12 Tf 1 0 0 1 72 600 Tm (down kafo) Tj ET",
          matrix: [1, 0, 0, 1, 0, 100],
        },
      ],
      [redaction("kafo", line(800))]
    );
    expect(out["page/Fm0"]).toContain("(up ) Tj");
    expect(out["page/Fm0"]).toContain("(down kafo) Tj");
  });

  // Drawn twice, a form's text is in two places at once: it could be on the
  // marked line either way, so every copy in it goes.
  it("takes every copy from a form drawn in two places", () => {
    const out = run(
      [
        {
          id: "page",
          content:
            "BT /F1 12 Tf 1 0 0 1 72 500 Tm (Other kafo text) Tj ET /Fm0 Do q 1 0 0 1 0 -60 cm /Fm0 Do Q",
        },
        {
          id: "page/Fm0",
          content: "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Alpha kafo beta) Tj ET",
        },
      ],
      [redaction("kafo", line(640))]
    );
    expect(out["page/Fm0"]).toContain("(Alpha  beta) Tj");
    expect(out.page).toContain("(Other kafo text) Tj");
  });

  // A form drawn as a header and again as a footer is on two lines, and
  // neither is the one marked: its text stays. Treated as nowhere, it was
  // taken out of both, with no mark on either.
  it("keeps a form's text when none of the places it is drawn is marked", () => {
    const out = run(
      [
        {
          id: "page",
          content:
            "BT /F1 12 Tf 1 0 0 1 72 400 Tm (body kafo) Tj ET " +
            "q 1 0 0 1 0 50 cm /Fm0 Do Q q 1 0 0 1 0 -600 cm /Fm0 Do Q",
        },
        { id: "page/Fm0", content: "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Header kafo) Tj ET" },
      ],
      [redaction("kafo", line(400))]
    );
    expect(out.page).toContain("(body ) Tj");
    expect(out["page/Fm0"]).toContain("(Header kafo) Tj");
  });

  // A slant keeps a line level; a negative size under a mirrored matrix draws
  // upright. Both were counted as turned, and lost the word from lines
  // nobody marked.
  it("counts slanted text, and a flipped size under a flipped matrix, as level", () => {
    const out = run(
      page(
        "BT /F1 12 Tf 1 0 0.2 1 72 400 Tm (slanted kafo) Tj ET\n" +
          "BT /F1 -12 Tf -1 0 0 -1 72 500 Tm (flipped kafo) Tj ET\n" +
          "BT /F1 12 Tf 1 0 0 1 72 700 Tm (marked kafo) Tj ET"
      ),
      [redaction("kafo", line(700))]
    );
    expect(out.page).toContain("(slanted kafo) Tj");
    expect(out.page).toContain("(flipped kafo) Tj");
    expect(out.page).toContain("(marked ) Tj");
  });

  // A matrix it cannot read is no place at all: taken as the identity, a
  // marked copy inside could be missed.
  it("treats a form whose matrix cannot be read as anywhere", () => {
    const streams = (matrix: [number, number, number, number, number, number]) => [
      {
        id: "page",
        content: "BT /F1 12 Tf 1 0 0 1 72 100 Tm (marked kafo) Tj ET /Fm0 Do",
      },
      {
        id: "page/Fm0",
        content: "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Form kafo) Tj ET",
        matrix,
      },
    ];
    const known = run(streams([1, 0, 0, 1, 0, 0]), [redaction("kafo", line(100))]);
    expect(known["page/Fm0"]).toContain("(Form kafo) Tj");
    const unknown = run(streams([NaN, 0, 0, 1, 0, 0]), [redaction("kafo", line(100))]);
    expect(unknown["page/Fm0"]).toContain("(Form ) Tj");
    expect(unknown.page).toContain("(marked ) Tj");
  });

  // A turned copy's box is tall: it ran across level lines at the same
  // height, and took the word from them, unmarked.
  it("lets a turned redaction's box take turned text only", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes(
            "BT /F1 14 Tf 0 1 -1 0 300 100 Tm (Ref kafo) Tj ET\n" +
              "BT /F1 12 Tf 1 0 0 1 360 135 Tm (Other kafo line) Tj ET"
          ),
          fonts: new Map([["F1", fontOf("F1", ALPHA)]]),
        },
      ],
      edits: [],
      redactions: [
        { ...redaction("kafo", { x: 286, y: 126, width: 18, height: 26 }), turned: true },
      ],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    if (!outcome.ok) throw new Error(outcome.failure.reason);
    const out = latin1(outcome.streams.get("page") ?? new Uint8Array());
    expect(out).toContain("(Ref ) Tj");
    expect(out).toContain("(Other kafo line) Tj");
  });

  // Drawn by the page, and again by a form listed after it: two places.
  it("places a form drawn by a form listed after it", () => {
    const out = run(
      [
        {
          id: "page",
          content:
            "BT /F1 12 Tf 1 0 0 1 72 400 Tm (body kafo) Tj ET " +
            "q 1 0 0 1 0 50 cm /Logo Do Q /Group Do",
        },
        {
          id: "page/Logo",
          content: "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Logo kafo) Tj ET",
        },
        { id: "page/Group", content: "q 1 0 0 1 0 -600 cm /Logo Do Q" },
      ].map((stream) =>
        stream.id === "page/Logo" ? { ...stream, aliases: ["page/Group/Logo"] } : stream
      ),
      [redaction("kafo", line(400))]
    );
    expect(out.page).toContain("(body ) Tj");
    expect(out["page/Logo"]).toContain("(Logo kafo) Tj");
  });

  // A footer form another page draws is not a place this page draws the
  // logo: it used to make the logo unplaceable, and strip it.
  it("places a form by the draws this page makes, ignoring forms it never draws", () => {
    const out = run(
      [
        {
          id: "page",
          content:
            "BT /F1 12 Tf 1 0 0 1 72 400 Tm (body kafo) Tj ET q 1 0 0 1 0 50 cm /Logo Do Q",
        },
        {
          id: "page/Logo",
          content: "BT /F1 12 Tf 1 0 0 1 72 700 Tm (Logo kafo) Tj ET",
          aliases: ["page/Footer/Logo"],
        },
        { id: "page/Footer", content: "q 1 0 0 1 0 -600 cm /Logo Do Q" },
      ],
      [redaction("kafo", line(400))]
    );
    expect(out.page).toContain("(body ) Tj");
    expect(out["page/Logo"]).toContain("(Logo kafo) Tj");
  });

  // A turned mark that finds no turned text takes nothing, and fails: it
  // used to fall back to every level copy on the page.
  it("fails a turned redaction that finds no turned text", () => {
    const outcome = rewriteContent({
      streams: [
        {
          id: "page",
          content: latin1Bytes("BT /F1 12 Tf 1 0 0 1 72 700 Tm (level kafo) Tj ET"),
          fonts: new Map([["F1", fontOf("F1", ALPHA)]]),
        },
      ],
      edits: [],
      redactions: [{ ...redaction("kafo", line(100)), turned: true }],
      fallbackFontName: "Fb",
      encodeFallback: (text) => latin1Bytes(text),
    });
    expect(outcome.ok).toBe(false);
  });

  // A turned line's second operator starts half a line along: measured by
  // where it starts, the marked word in it stayed in the file.
  it("takes every copy in turned text, and leaves level text on other lines", () => {
    const out = run(
      page(
        "BT /F1 14 Tf 0 1 -1 0 300 100 Tm (kafo and ) Tj 57.6 0 Td (kafo) Tj ET\n" +
          "BT /F1 12 Tf 1 0 0 1 72 700 Tm (level kafo) Tj ET"
      ),
      [redaction("kafo", line(100, 14))]
    );
    expect(out.page).toContain("( and ) Tj");
    expect(out.page).toContain("() Tj");
    expect(out.page).toContain("(level kafo) Tj");
  });
});
