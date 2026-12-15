import { describe, expect, it } from "vitest";
import { fontFile, resolveFace } from "./catalogue";
import { drawingOrder, orderEvidence, readingOrder } from "./reading-order";

/*
 * The drawn strings are what a reader gets back from each line as fontkit
 * sets it — pre-posed vowel signs first, rephs where the script draws them —
 * taken from a document generated and read back.
 */
const LINES: readonly { script: string; read: string; drawn: string }[] = [
  {
    script: "Devanagari",
    read: "कार्य धर्म पूर्वी किताब कीर्ति शर्मा",
    drawn: "कायर् धमर् पूवीर् िकताब कीितर् शमार्",
  },
  {
    script: "Bengali",
    read: "কর্ম বর্ষা কিতাব সূর্য কোথায়",
    drawn: "কমর্ বষর্া িকতাব সূযর্ েকাথায়",
  },
  { script: "Gujarati", read: "કાર્ય ધર્મ કિતાબ", drawn: "કાયર્ ધમર્ િકતાબ" },
  { script: "Oriya", read: "କାର୍ଯ୍ୟ ଧର୍ମ କେବେ", drawn: "କାଯର୍୍ୟ ଧମର୍ େକେବ" },
  { script: "Tamil", read: "கொண்டு பெயர் வேலை", drawn: "ெகாண்டு ெபயர் ேவைல" },
  { script: "Malayalam", read: "കൊണ്ട് പേര്", drawn: "െകാണ്ട് േപര്" },
  { script: "Gurmukhi", read: "ਕਿਤਾਬ ਧਰਮ", drawn: "ਿਕਤਾਬ ਧਰਮ" },
  { script: "Telugu", read: "నమస్కారం ప్రపంచం", drawn: "నమసా్కరం ప్రపంచం" },
  { script: "Kannada", read: "ನಮಸ್ಕಾರ ಜಗತ್ತು", drawn: "ನಮಸಾ್ಕರ ಜಗತು್ತ" },
  { script: "Malayalam, mid-word", read: "വളരെ നന്ദി", drawn: "വളെര നന്ദി" },
  // Its consonants sit where Devanagari's vowel signs do, and are no signs.
  {
    script: "Sinhala",
    read: "බොහොම ස්තූතියි ලෝකය",
    drawn: "ෙබාෙහාම ස්තූතියි ෙලා්කය",
  },
  // A two-part vowel is drawn as a copy of េ and the vowel itself.
  { script: "Khmer", read: "សួស្តីពិភពលោក", drawn: "សួស្តីពិភពេលោក" },
  // And a subscript ro in front of its consonant, behind a pre-posed vowel.
  {
    script: "Khmer, subscript ro",
    read: "អរគុណច្រើន ស្ត្រី",
    drawn: "អរគុណេ្រចើន ្រស្តី",
  },
];

const nfc = (text: string) => text.normalize("NFC");

describe("Indic text in reading order", () => {
  for (const { script, read, drawn } of LINES) {
    it(`puts ${script} back in the order it is read`, () => {
      expect(nfc(readingOrder(drawn))).toBe(nfc(read));
    });

    it(`gives ${script} in the order it is drawn, to find it in a file`, () => {
      expect(nfc(drawingOrder(read))).toBe(nfc(drawn));
    });
  }

  it("comes back from the order it is drawn in to the order it is read", () => {
    for (const { read } of LINES)
      expect(nfc(readingOrder(drawingOrder(read)))).toBe(nfc(read));
  });

  // A pre-posed vowel sign that ends a word has no consonant after it, which
  // drawn order always gives it: text like that is read as it stands.
  it("leaves text that shows it is in reading order as it is", () => {
    expect(readingOrder("कवि किताब लिखते हैं")).toBe("कवि किताब लिखते हैं");
    expect(readingOrder("Hello, world")).toBe("Hello, world");
  });

  it("says what order a piece of text shows it is in, when it shows one", () => {
    expect(orderEvidence("िकताब")).toBe("drawn");
    expect(orderEvidence("कवि")).toBe("read");
    expect(orderEvidence("किताब")).toBeNull();
    expect(orderEvidence("Hello, world")).toBeNull();
  });

  it("takes ambiguous text as drawn, unless told the page is in reading order", () => {
    expect(readingOrder("किताब")).toBe("कतिाब");
    expect(readingOrder("किताब", "read")).toBe("किताब");
    // A sure sign of drawn order outweighs what the page was taken to be.
    expect(readingOrder("िकताब", "read")).toBe("किताब");
  });

  it("does not touch text of other scripts", () => {
    expect(drawingOrder("Доброго дня")).toBe("Доброго дня");
    expect(drawingOrder("שלום")).toBe("שלום");
  });
});

describe("a face for letters a document's own face lacks", () => {
  it("takes Arial's, Times New Roman's and Courier New's letter widths", () => {
    expect(
      resolveFace("cyrillic", {
        class: "sans",
        bold: false,
        italic: false,
        metricsOf: "arial",
      })
    ).toEqual({ family: "arimo", weight: "regular" });
    expect(
      resolveFace("latin", {
        class: "serif",
        bold: true,
        italic: true,
        metricsOf: "times",
      })
    ).toEqual({ family: "tinos", weight: "boldItalic" });
    expect(
      resolveFace("hebrew", {
        class: "mono",
        bold: false,
        italic: false,
        metricsOf: "courier",
      })
    ).toEqual({ family: "cousine", weight: "regular" });
  });

  it("matches serif, sans and monospaced otherwise", () => {
    expect(
      resolveFace("greek", { class: "serif", bold: false, italic: true }).family
    ).toBe("noto-serif");
    expect(
      resolveFace("latin", { class: "mono", bold: true, italic: false }).family
    ).toBe("noto-sans-mono");
    expect(
      resolveFace("cyrillic", { class: "sans", bold: false, italic: false }).family
    ).toBe("noto-sans");
  });

  // fontkit runs out of memory laying out Noto Nastaliq Urdu, so Urdu is
  // set in Naskh whatever the document's face.
  it("sets Arabic-script text in Naskh, serif or sans", () => {
    for (const style of ["serif", "sans"] as const) {
      expect(
        resolveFace("arabic", { class: style, bold: false, italic: false }).family
      ).toBe("noto-sans-arabic");
    }
  });

  it("sets Chinese, Japanese and Korean in serif for a Song or Mincho document", () => {
    expect(
      resolveFace("han", {
        class: "serif",
        bold: false,
        italic: false,
        languageHint: "ja",
      }).family
    ).toBe("noto-serif-jp");
    expect(resolveFace("hangul", { class: "sans", bold: true, italic: false })).toEqual({
      family: "noto-sans-kr",
      weight: "bold",
    });
  });

  it("falls back to the styles a family has", () => {
    expect(fontFile("noto-sans-mono", "italic")?.file).toBe("noto-sans-mono-regular.ttf");
    expect(fontFile("noto-sans-sc", "boldItalic")?.file).toBe("noto-sans-sc-bold.ttf");
    expect(fontFile("tinos", "boldItalic")?.file).toBe("tinos-bold-italic.ttf");
  });
});
