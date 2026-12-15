import { describe, expect, it } from "vitest";
import {
  FONT_ASSETS,
  baseDirection,
  breakOpportunities,
  downloadCostOf,
  familiesFor,
  fontFile,
  fontFor,
  hasRealBold,
  layoutText,
  resolveFamily,
  resolveLevels,
  scriptOf,
  scriptsIn,
  segmentByScript,
  visualOrder,
  visualSegments,
  winAnsiCovers,
  wrapLines,
  type Measure,
  type ResolvedFont,
} from "./index";

/**
 * A measurer with no font behind it: every character is one unit wide, except
 * the ones that are two.
 *
 * Fake widths are not a weaker test than real ones here — they are a stronger
 * one. Line breaking is arithmetic over widths, and using a real font would
 * make every expectation depend on a 2 MB binary that can be revised upstream.
 * The CJK double-width rule is kept because it is the one metric fact that
 * changes which break is chosen.
 */
const measure: Measure = (text, _font, size) => {
  let width = 0;
  for (const character of text) {
    const cp = character.codePointAt(0) ?? 0;
    const wide = (cp >= 0x3000 && cp <= 0x9fff) || (cp >= 0xac00 && cp <= 0xd7af);
    width += wide ? size : size / 2;
  }
  return width;
};

describe("script detection", () => {
  it("names the writing system of a character", () => {
    expect(scriptOf("A".codePointAt(0) as number)).toBe("latin");
    expect(scriptOf("Я".codePointAt(0) as number)).toBe("cyrillic");
    expect(scriptOf("م".codePointAt(0) as number)).toBe("arabic");
    expect(scriptOf("日".codePointAt(0) as number)).toBe("han");
    expect(scriptOf("の".codePointAt(0) as number)).toBe("kana");
    expect(scriptOf("한".codePointAt(0) as number)).toBe("hangul");
    expect(scriptOf("न".codePointAt(0) as number)).toBe("devanagari");
    expect(scriptOf("ก".codePointAt(0) as number)).toBe("thai");
    expect(scriptOf(" ".codePointAt(0) as number)).toBe("common");
  });

  it("treats Vietnamese as Latin", () => {
    // Latin Extended Additional. A table that stops at 0x024f calls this
    // 'common' and picks a font that has no glyph for it.
    expect(scriptsIn("Tiếng Việt")).toEqual(["latin"]);
  });

  it("keeps punctuation and digits with their neighbours", () => {
    const runs = segmentByScript("Hello, 世界 2024!");
    expect(runs.map((r) => r.script)).toEqual(["latin", "han"]);
    expect(runs[0]?.text).toBe("Hello, ");
    expect(runs[1]?.text).toBe("世界 2024!");
  });

  it("gives a leading punctuation run to what follows it", () => {
    // A quotation mark is not evidence of any script. Starting a run on it
    // would pick a font at random and then hand the Cyrillic that follows to
    // a second, different one.
    const runs = segmentByScript("«Привет»");
    expect(runs).toHaveLength(1);
    expect(runs[0]?.script).toBe("cyrillic");
    expect(runs[0]?.text).toBe("«Привет»");
  });

  it("reassembles to the original string", () => {
    for (const sample of [
      "Contact 田中さん at once",
      "مرحبا world",
      "",
      "   ",
      "नमस्ते / hello",
    ]) {
      expect(
        segmentByScript(sample)
          .map((r) => r.text)
          .join("")
      ).toBe(sample);
    }
  });
});

describe("bidirectional ordering", () => {
  it("takes its direction from the first strong character", () => {
    expect(baseDirection("hello")).toBe("ltr");
    expect(baseDirection("مرحبا")).toBe("rtl");
    expect(baseDirection("שלום")).toBe("rtl");
    expect(baseDirection("  123  مرحبا")).toBe("rtl");
    expect(baseDirection("123")).toBe("ltr");
    expect(baseDirection("")).toBe("ltr");
  });

  it("leaves a purely left-to-right line alone", () => {
    expect(visualOrder("Hello world")).toBe("Hello world");
  });

  it("puts a right-to-left run last when the paragraph is left-to-right", () => {
    // "Name: " is LTR, so it stays first; the Hebrew word reverses.
    const segments = visualSegments("Name: שלום");
    expect(segments.map((s) => s.direction)).toEqual(["ltr", "rtl"]);
    expect(segments[0]?.text).toBe("Name: ");
    expect(segments[1]?.text).toBe("שלום");
  });

  it("puts a left-to-right run last when the paragraph is right-to-left", () => {
    const segments = visualSegments("مرحبا PDF");
    // Visually: PDF sits on the left, the Arabic word on the right. The space
    // between them belongs to the Arabic run — it resolved to the paragraph
    // level — so the last segment carries it and draws it on its own left.
    expect(segments[0]?.text).toBe("PDF");
    expect(segments[segments.length - 1]?.text.trim()).toBe("مرحبا");
  });

  it("keeps digits reading left to right inside right-to-left text", () => {
    // The great giveaway of a broken implementation: a year rendered backwards.
    const order = visualOrder("مرحبا 2024 مرحبا");
    expect(order).toContain("2024");
    expect(order).not.toContain("4202");
  });

  it("does not reverse the characters inside a right-to-left run", () => {
    // fontkit shapes from logical order; reversing here would disconnect every
    // letter. The run moves, its contents do not.
    const segments = visualSegments("Hello مرحبا");
    const arabic = segments.find((s) => s.direction === "rtl");
    expect(arabic?.text).toBe("مرحبا");
  });

  it("gives Arabic-Indic digits a level above the surrounding text", () => {
    const levels = resolveLevels("مرحبا ٢٠٢٤");
    // Base level 1 (rtl); Arabic numbers resolve to level 2.
    expect(Math.max(...levels)).toBe(2);
  });

  it("nests a Latin quotation inside an Arabic sentence", () => {
    const order = visualOrder('العربية "one two" العربية');
    expect(order).toContain("one two");
  });

  it("returns trailing whitespace to the paragraph level", () => {
    const levels = resolveLevels("שלום   ");
    expect(levels.slice(-3)).toEqual([1, 1, 1]);
  });

  it("round-trips every character exactly once", () => {
    for (const sample of ["Name: שלום 2024", "مرحبا PDF 1.7", "plain ascii"]) {
      const reordered = visualOrder(sample);
      expect([...reordered].sort().join("")).toBe([...sample].sort().join(""));
    }
  });
});

describe("font resolution", () => {
  it("keeps plain English on the built-in fonts", () => {
    expect(winAnsiCovers("Hello, world! (2024) — ok")).toBe(true);
    expect(familiesFor("Hello, world!")).toEqual([]);
    const font = fontFor("Hello", "latin", { size: 12 });
    expect(font.kind).toBe("standard");
  });

  it("moves Latin that WinAnsi cannot encode onto Noto Sans", () => {
    // The bug this whole package exists for: Polish threw during export.
    expect(winAnsiCovers("Żółć")).toBe(false);
    expect(familiesFor("Żółć")).toEqual(["noto-sans"]);
    expect(familiesFor("Türkçe İstanbul")).toEqual(["noto-sans"]);
    expect(familiesFor("Tiếng Việt")).toEqual(["noto-sans"]);
  });

  it("picks one file per script and no more", () => {
    expect(familiesFor("Привет")).toEqual(["noto-sans"]);
    expect(familiesFor("Γειά σου")).toEqual(["noto-sans"]);
    expect(familiesFor("مرحبا")).toEqual(["noto-sans-arabic"]);
    expect(familiesFor("नमस्ते")).toEqual(["noto-sans-devanagari"]);
    expect(familiesFor("สวัสดี")).toEqual(["noto-sans-thai"]);
  });

  it("uses the language hint to choose a Han font", () => {
    expect(resolveFamily("han")).toBe("noto-sans-sc");
    expect(resolveFamily("han", "ja")).toBe("noto-sans-jp");
    expect(resolveFamily("han", "zh-TW")).toBe("noto-sans-tc");
    expect(resolveFamily("han", "ko")).toBe("noto-sans-kr");
  });

  it("reports what a string will cost to download", () => {
    expect(downloadCostOf(familiesFor("Hello"))).toBe(0);
    expect(downloadCostOf(familiesFor("日本語"))).toBeGreaterThan(1_000_000);
    expect(
      downloadCostOf(familiesFor("日本語"), new Set(["noto-sans-sc" as const]))
    ).toBe(0);
  });

  it("names a real file and a real licence for every catalogue entry", () => {
    for (const asset of FONT_ASSETS) {
      // Noto is SIL OFL; Arimo, Tinos and Cousine, the faces made to Arial's,
      // Times New Roman's and Courier New's widths, are Apache-2.0.
      expect(asset.licence).toBe(
        ["arimo", "tinos", "cousine"].includes(asset.id) ? "Apache-2.0" : "OFL-1.1"
      );
      expect(asset.scripts.length).toBeGreaterThan(0);
      for (const weight of ["regular", "bold", "italic", "boldItalic"] as const) {
        const file = fontFile(asset.id, weight);
        expect(file).toBeDefined();
        expect(file?.upstream).toMatch(/^https:\/\//);
        expect(file?.bytes).toBeGreaterThan(0);
      }
      // Bold falls back to regular rather than going missing.
      expect(fontFile(asset.id, "bold")?.file).toBe(
        hasRealBold(asset.id) ? `${asset.id}-bold.ttf` : `${asset.id}-regular.ttf`
      );
    }
  });

  it("has a catalogue entry for every family a script resolves to", () => {
    const ids = new Set(FONT_ASSETS.map((a) => a.id));
    for (const sample of [
      "Żółć",
      "Привет",
      "Γειά",
      "مرحبا",
      "שלום",
      "नमस्ते",
      "বাংলা",
      "ਪੰਜਾਬੀ",
      "ગુજરાતી",
      "ଓଡ଼ିଆ",
      "தமிழ்",
      "తెలుగు",
      "ಕನ್ನಡ",
      "മലയാളം",
      "සිංහල",
      "ไทย",
      "ລາວ",
      "ខ្មែរ",
      "မြန်မာ",
      "ქართული",
      "Հայերեն",
      "አማርኛ",
      "日本語",
      "简体中文",
      "한국어",
    ]) {
      for (const family of familiesFor(sample)) {
        expect(ids, `${sample} resolved to ${family}`).toContain(family);
      }
    }
  });
});

describe("line breaking", () => {
  it("breaks after spaces", () => {
    const lines = wrapLines("one two three four", { size: 10, maxWidth: 50 }, measure);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(" ")).toBe("one two three four");
  });

  it("breaks Japanese between characters, because it has no spaces", () => {
    // A wrapper that only knows about spaces returns one line here and the
    // text runs off the page. This is the single most visible non-Latin bug.
    const text = "日本語のテキストは空白で区切られていません";
    const lines = wrapLines(text, { size: 10, maxWidth: 50 }, measure);
    expect(lines.length).toBeGreaterThan(3);
    expect(lines.join("")).toBe(text);
    for (const line of lines) {
      expect(
        measure(line, { kind: "standard", bold: false, italic: false }, 10)
      ).toBeLessThanOrEqual(50);
    }
  });

  it("never starts a line with a combining mark", () => {
    const stops = breakOpportunities("नमस्ते");
    // Every stop must fall before a base character, never before a mark.
    for (const stop of stops) {
      const cp = "नमस्ते".codePointAt(stop) ?? 0;
      expect(cp >= 0x093a && cp <= 0x094f).toBe(false);
    }
  });

  // As the browser breaks them on the page, so a text box wraps where its
  // preview does: สวัสดี|ครับ, never inside either word.
  it("breaks Thai only between its words", () => {
    expect(breakOpportunities("สวัสดีครับ")).toEqual(["สวัสดี".length]);
  });

  it("keeps closing punctuation off the start of a line, and opening off the end", () => {
    const text = "你好。「世界」";
    const stops = breakOpportunities(text);
    expect(stops).not.toContain(text.indexOf("。"));
    expect(stops).not.toContain(text.indexOf("「") + 1);
    expect(stops).not.toContain(text.indexOf("」"));
    expect(stops).toContain(text.indexOf("好"));
  });

  it("breaks a single unbreakable word rather than overflowing", () => {
    const lines = wrapLines("supercalifragilistic", { size: 10, maxWidth: 25 }, measure);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join("")).toBe("supercalifragilistic");
  });

  it("keeps explicit newlines", () => {
    expect(wrapLines("a\n\nb", { size: 10 }, measure)).toEqual(["a", "", "b"]);
  });
});

describe("layout", () => {
  const standard: ResolvedFont = { kind: "standard", bold: false, italic: false };

  it("places a plain line at the origin", () => {
    const layout = layoutText("Hello", { size: 10 }, measure);
    expect(layout.lines).toHaveLength(1);
    expect(layout.lines[0]?.runs[0]?.x).toBe(0);
    expect(layout.direction).toBe("ltr");
    expect(layout.families).toEqual([]);
  });

  it("advances x across runs and never leaves a gap", () => {
    const layout = layoutText("Hello 世界", { size: 10 }, measure);
    const runs = layout.lines[0]?.runs ?? [];
    expect(runs.length).toBeGreaterThan(1);
    for (let i = 1; i < runs.length; i++) {
      expect(runs[i]?.x).toBeCloseTo(
        (runs[i - 1]?.x ?? 0) + (runs[i - 1]?.width ?? 0),
        6
      );
    }
  });

  it("gives each script its own font on a mixed line", () => {
    const layout = layoutText("Contact 田中", { size: 10, languageHint: "ja" }, measure);
    const runs = layout.lines[0]?.runs ?? [];
    expect(runs.some((r) => r.font.kind === "standard")).toBe(true);
    expect(
      runs.some((r) => r.font.kind === "embedded" && r.font.family === "noto-sans-jp")
    ).toBe(true);
    expect(layout.families).toContain("noto-sans-jp");
  });

  it("lays a right-to-left line out right-aligned by default", () => {
    const layout = layoutText("مرحبا", { size: 10, maxWidth: 100 }, measure);
    expect(layout.direction).toBe("rtl");
    const first = layout.lines[0]?.runs[0];
    expect(first?.x).toBeGreaterThan(0);
    expect((first?.x ?? 0) + (first?.width ?? 0)).toBeCloseTo(100, 6);
  });

  it("centres when asked", () => {
    const layout = layoutText(
      "abcd",
      { size: 10, maxWidth: 100, align: "center" },
      measure
    );
    const run = layout.lines[0]?.runs[0];
    expect(run?.x).toBeCloseTo((100 - measure("abcd", standard, 10)) / 2, 6);
  });

  it("stacks baselines by the line height", () => {
    const layout = layoutText("a\nb\nc", { size: 10, lineHeight: 20 }, measure);
    const baselines = layout.lines.map((l) => l.baseline);
    expect(baselines[0] ?? -1).toBeCloseTo(8, 6);
    expect((baselines[1] ?? 0) - (baselines[0] ?? 0)).toBeCloseTo(20, 6);
    expect(layout.height).toBeCloseTo(60, 6);
  });

  it("puts the digits of an Arabic sentence back in reading order", () => {
    const layout = layoutText("مرحبا 2024", { size: 10 }, measure);
    const texts = (layout.lines[0]?.runs ?? []).map((r) => r.text).join("");
    expect(texts).toContain("2024");
  });
});
