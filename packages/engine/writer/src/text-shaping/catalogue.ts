import { type Script, scriptsIn } from "./script";

/**
 * Which font file covers which writing system.
 *
 * The product is meant to work in about 180 countries, and the honest reading
 * of that is: a person types their own language into a text box and the
 * exported PDF shows it. Before this, anything outside WinAnsi threw during
 * export — not "looked wrong", *threw* — so Polish, Czech, Turkish, Greek,
 * Russian, Arabic, Hindi, Thai, Japanese, Chinese and Korean were all equally
 * impossible.
 *
 * Nearly everything here is Noto, for one reason: it is the only family with
 * a coherent design across every script, released under the SIL Open Font
 * Licence, so there is no per-language procurement question and no visual
 * lurch when a document mixes two scripts on one line. The exceptions are
 * Arimo, Tinos and Cousine (Apache-2.0), drawn to the letter widths of Arial,
 * Times New Roman and Courier New, so a word set in one takes the room the
 * original had.
 *
 * `bytes` is load-bearing, not documentation. A font is fetched the moment the
 * user types a character that needs it, and the CJK files are 5–15 MB — the
 * interface has to be able to say so before it starts. See `docs/fonts.md`.
 */

/**
 * A family in the catalogue. The same string is the stem of its files' names
 * and the `font-family` the web preview registers its faces under.
 */
export type FontFamilyId =
  | "noto-sans"
  | "noto-sans-arabic"
  | "noto-sans-hebrew"
  | "noto-sans-devanagari"
  | "noto-sans-bengali"
  | "noto-sans-gurmukhi"
  | "noto-sans-gujarati"
  | "noto-sans-oriya"
  | "noto-sans-tamil"
  | "noto-sans-telugu"
  | "noto-sans-kannada"
  | "noto-sans-malayalam"
  | "noto-sans-sinhala"
  | "noto-sans-thai"
  | "noto-sans-lao"
  | "noto-sans-khmer"
  | "noto-sans-myanmar"
  | "noto-sans-georgian"
  | "noto-sans-armenian"
  | "noto-sans-ethiopic"
  | "noto-sans-jp"
  | "noto-sans-sc"
  | "noto-sans-tc"
  | "noto-sans-kr"
  | "noto-serif"
  | "noto-sans-mono"
  | "arimo"
  | "tinos"
  | "cousine"
  | "noto-serif-jp"
  | "noto-serif-sc"
  | "noto-serif-tc"
  | "noto-serif-kr";

/**
 * A face within a family. Named `FontWeight` for its first two members; a
 * family that has no italic answers for it with its upright face.
 */
export type FontWeight = "regular" | "bold" | "italic" | "boldItalic";

/** How a family's letters are built, which is what a substitute has to match. */
export type FontClass = "sans" | "serif" | "mono";

/**
 * The face whose letter widths a family was made to match, one for one —
 * so a word it sets in a line of that face takes the room the line had.
 */
export type MetricsOf = "arial" | "times" | "courier";

/**
 * One file of a family. `bytes` is its declared size: the interface quotes it
 * before a download starts, and `npm run fonts:fetch` flags it once the real
 * file has drifted from it.
 */
export type FontFile = {
  /** Name on disk and in the URL path. Identical in both places on purpose. */
  readonly file: string;
  /** Where `npm run fonts:fetch` gets it; recorded so the licence is auditable. */
  readonly upstream: string;
  readonly bytes: number;
};

/**
 * A family as the catalogue lists it: the scripts it covers, its licence and
 * build, and a file for each face it really has. A bold or italic it lacks is
 * synthesised at export, and `fontFile` falls back to a face that exists.
 */
export type FontAsset = {
  readonly id: FontFamilyId;
  /** Shown in the font picker. */
  readonly label: string;
  readonly scripts: readonly Script[];
  readonly licence: "OFL-1.1" | "Apache-2.0";
  readonly class: FontClass;
  readonly metricsOf?: MetricsOf;
  readonly regular: FontFile;
  /**
   * Where the family has a bold face. Where it has none, bold is synthesised
   * by stroking the outline — see `FontBook` — which looks worse and costs
   * more than a real bold.
   */
  readonly bold?: FontFile;
  /** Present where the family has a real italic; otherwise it is slanted. */
  readonly italic?: FontFile;
  readonly boldItalic?: FontFile;
};

/**
 * Static instances, from the Noto project's own release repository.
 *
 * Google Fonts now publishes these families only as variable fonts, and those
 * turned out to be a bad fit twice over: they are three to four times the size
 * of a single static instance, and fontkit's outline reader chokes on the
 * variable Malayalam and Gurmukhi files, which silently dropped those two
 * languages. Static instances are smaller, carry a real bold, and shape.
 */
const NOTO = "https://cdn.jsdelivr.net/gh/notofonts/notofonts.github.io@main/fonts";
/**
 * The CJK families are not in that repository. Static instances, as the
 * Google Fonts service builds them: one
 * TrueType file per weight. The variable files are the Thin weight until
 * instanced, and fontkit cannot instance them — every Chinese, Japanese and
 * Korean character exported was Thin.
 */
const GSTATIC = "https://fonts.gstatic.com/s";
/** Arimo, Tinos and Cousine: the metric-compatible faces, Apache-2.0. */
const CROS = "https://cdn.jsdelivr.net/gh/googlefonts";

const SUFFIX: Readonly<Record<FontWeight, string>> = {
  regular: "regular",
  bold: "bold",
  italic: "italic",
  boldItalic: "bold-italic",
};

/** One file of a family, by its full upstream address. */
const face = (
  id: FontFamilyId,
  style: FontWeight,
  upstream: string,
  bytes: number
): FontFile => ({ file: `${id}-${SUFFIX[style]}.ttf`, upstream, bytes });

const staticFamily = (
  id: FontFamilyId,
  label: string,
  scripts: readonly Script[],
  dir: string,
  regularBytes: number,
  boldBytes: number
): FontAsset => ({
  id,
  label,
  scripts,
  licence: "OFL-1.1",
  class: "sans",
  regular: {
    file: `${id}-regular.ttf`,
    upstream: `${NOTO}/${dir}/hinted/ttf/${dir}-Regular.ttf`,
    bytes: regularBytes,
  },
  bold: {
    file: `${id}-bold.ttf`,
    upstream: `${NOTO}/${dir}/hinted/ttf/${dir}-Bold.ttf`,
    bytes: boldBytes,
  },
});

/**
 * Ordered by how much of the world each one unlocks. `scripts/fetch-fonts.mjs`
 * reads the files out of this source in two passes — the `staticFamily`
 * entries, then every `face(…)` — so it downloads in a different order.
 */
export const FONT_ASSETS: readonly FontAsset[] = [
  {
    id: "noto-sans",
    label: "Noto Sans",
    scripts: ["latin", "cyrillic", "greek", "common"],
    licence: "OFL-1.1",
    class: "sans",
    regular: face(
      "noto-sans",
      "regular",
      `${NOTO}/NotoSans/hinted/ttf/NotoSans-Regular.ttf`,
      621_572
    ),
    bold: face(
      "noto-sans",
      "bold",
      `${NOTO}/NotoSans/hinted/ttf/NotoSans-Bold.ttf`,
      631_484
    ),
    italic: face(
      "noto-sans",
      "italic",
      `${NOTO}/NotoSans/hinted/ttf/NotoSans-Italic.ttf`,
      639_124
    ),
    boldItalic: face(
      "noto-sans",
      "boldItalic",
      `${NOTO}/NotoSans/hinted/ttf/NotoSans-BoldItalic.ttf`,
      646_092
    ),
  },
  {
    id: "arimo",
    label: "Arimo",
    scripts: ["latin", "cyrillic", "greek", "hebrew", "common"],
    licence: "Apache-2.0",
    class: "sans",
    metricsOf: "arial",
    regular: face(
      "arimo",
      "regular",
      `${CROS}/Arimo@main/fonts/ttf/Arimo-Regular.ttf`,
      478_712
    ),
    bold: face("arimo", "bold", `${CROS}/Arimo@main/fonts/ttf/Arimo-Bold.ttf`, 485_872),
    italic: face(
      "arimo",
      "italic",
      `${CROS}/Arimo@main/fonts/ttf/Arimo-Italic.ttf`,
      502_332
    ),
    boldItalic: face(
      "arimo",
      "boldItalic",
      `${CROS}/Arimo@main/fonts/ttf/Arimo-BoldItalic.ttf`,
      508_508
    ),
  },
  {
    id: "tinos",
    label: "Tinos",
    scripts: ["latin", "cyrillic", "greek", "hebrew", "common"],
    licence: "Apache-2.0",
    class: "serif",
    metricsOf: "times",
    regular: face(
      "tinos",
      "regular",
      `${CROS}/Tinos@main/fonts/ttf/Tinos-Regular.ttf`,
      521_588
    ),
    bold: face("tinos", "bold", `${CROS}/Tinos@main/fonts/ttf/Tinos-Bold.ttf`, 597_880),
    italic: face(
      "tinos",
      "italic",
      `${CROS}/Tinos@main/fonts/ttf/Tinos-Italic.ttf`,
      565_016
    ),
    boldItalic: face(
      "tinos",
      "boldItalic",
      `${CROS}/Tinos@main/fonts/ttf/Tinos-BoldItalic.ttf`,
      578_976
    ),
  },
  {
    id: "cousine",
    label: "Cousine",
    scripts: ["latin", "cyrillic", "greek", "hebrew", "common"],
    licence: "Apache-2.0",
    class: "mono",
    metricsOf: "courier",
    regular: face(
      "cousine",
      "regular",
      `${CROS}/Cousine@main/fonts/ttf/Cousine-Regular.ttf`,
      296_856
    ),
    bold: face(
      "cousine",
      "bold",
      `${CROS}/Cousine@main/fonts/ttf/Cousine-Bold.ttf`,
      298_048
    ),
    italic: face(
      "cousine",
      "italic",
      `${CROS}/Cousine@main/fonts/ttf/Cousine-Italic.ttf`,
      306_880
    ),
    boldItalic: face(
      "cousine",
      "boldItalic",
      `${CROS}/Cousine@main/fonts/ttf/Cousine-BoldItalic.ttf`,
      308_292
    ),
  },
  {
    id: "noto-serif",
    label: "Noto Serif",
    scripts: ["latin", "cyrillic", "greek", "common"],
    licence: "OFL-1.1",
    class: "serif",
    regular: face(
      "noto-serif",
      "regular",
      `${NOTO}/NotoSerif/hinted/ttf/NotoSerif-Regular.ttf`,
      712_444
    ),
    bold: face(
      "noto-serif",
      "bold",
      `${NOTO}/NotoSerif/hinted/ttf/NotoSerif-Bold.ttf`,
      747_144
    ),
    italic: face(
      "noto-serif",
      "italic",
      `${NOTO}/NotoSerif/hinted/ttf/NotoSerif-Italic.ttf`,
      756_796
    ),
    boldItalic: face(
      "noto-serif",
      "boldItalic",
      `${NOTO}/NotoSerif/hinted/ttf/NotoSerif-BoldItalic.ttf`,
      779_236
    ),
  },
  {
    id: "noto-sans-mono",
    label: "Noto Sans Mono",
    scripts: ["latin", "cyrillic", "greek", "common"],
    licence: "OFL-1.1",
    class: "mono",
    regular: face(
      "noto-sans-mono",
      "regular",
      `${NOTO}/NotoSansMono/hinted/ttf/NotoSansMono-Regular.ttf`,
      596_428
    ),
    bold: face(
      "noto-sans-mono",
      "bold",
      `${NOTO}/NotoSansMono/hinted/ttf/NotoSansMono-Bold.ttf`,
      610_908
    ),
  },
  staticFamily(
    "noto-sans-arabic",
    "Noto Sans Arabic",
    ["arabic"],
    "NotoSansArabic",
    234_892,
    261_460
  ),
  staticFamily(
    "noto-sans-devanagari",
    "Noto Sans Devanagari",
    ["devanagari"],
    "NotoSansDevanagari",
    243_520,
    250_176
  ),
  staticFamily(
    "noto-sans-hebrew",
    "Noto Sans Hebrew",
    ["hebrew"],
    "NotoSansHebrew",
    26_860,
    26_860
  ),
  staticFamily(
    "noto-sans-thai",
    "Noto Sans Thai",
    ["thai"],
    "NotoSansThai",
    37_780,
    37_824
  ),
  staticFamily(
    "noto-sans-bengali",
    "Noto Sans Bengali",
    ["bengali"],
    "NotoSansBengali",
    143_072,
    144_828
  ),
  staticFamily(
    "noto-sans-tamil",
    "Noto Sans Tamil",
    ["tamil"],
    "NotoSansTamil",
    73_992,
    77_176
  ),
  staticFamily(
    "noto-sans-telugu",
    "Noto Sans Telugu",
    ["telugu"],
    "NotoSansTelugu",
    235_176,
    243_412
  ),
  staticFamily(
    "noto-sans-gujarati",
    "Noto Sans Gujarati",
    ["gujarati"],
    "NotoSansGujarati",
    200_704,
    201_032
  ),
  staticFamily(
    "noto-sans-kannada",
    "Noto Sans Kannada",
    ["kannada"],
    "NotoSansKannada",
    182_416,
    187_208
  ),
  staticFamily(
    "noto-sans-malayalam",
    "Noto Sans Malayalam",
    ["malayalam"],
    "NotoSansMalayalam",
    112_936,
    118_480
  ),
  staticFamily(
    "noto-sans-gurmukhi",
    "Noto Sans Gurmukhi",
    ["gurmukhi"],
    "NotoSansGurmukhi",
    55_172,
    55_088
  ),
  staticFamily(
    "noto-sans-oriya",
    "Noto Sans Oriya",
    ["oriya"],
    "NotoSansOriya",
    131_216,
    130_104
  ),
  staticFamily(
    "noto-sans-sinhala",
    "Noto Sans Sinhala",
    ["sinhala"],
    "NotoSansSinhala",
    154_912,
    192_976
  ),
  staticFamily(
    "noto-sans-khmer",
    "Noto Sans Khmer",
    ["khmer"],
    "NotoSansKhmer",
    114_576,
    113_740
  ),
  staticFamily("noto-sans-lao", "Noto Sans Lao", ["lao"], "NotoSansLao", 35_884, 37_252),
  staticFamily(
    "noto-sans-myanmar",
    "Noto Sans Myanmar",
    ["myanmar"],
    "NotoSansMyanmar",
    195_088,
    208_760
  ),
  staticFamily(
    "noto-sans-georgian",
    "Noto Sans Georgian",
    ["georgian"],
    "NotoSansGeorgian",
    52_888,
    54_748
  ),
  staticFamily(
    "noto-sans-armenian",
    "Noto Sans Armenian",
    ["armenian"],
    "NotoSansArmenian",
    30_752,
    30_784
  ),
  staticFamily(
    "noto-sans-ethiopic",
    "Noto Sans Ethiopic",
    ["ethiopic"],
    "NotoSansEthiopic",
    376_804,
    375_172
  ),
  {
    id: "noto-sans-jp",
    label: "Noto Sans Japanese",
    scripts: ["kana", "han"],
    licence: "OFL-1.1",
    class: "sans",
    regular: face(
      "noto-sans-jp",
      "regular",
      `${GSTATIC}/notosansjp/v56/-F6jfjtqLzI2JPCgQBnw7HFyzSD-AsregP8VFBEj75s.ttf`,
      5_324_144
    ),
    bold: face(
      "noto-sans-jp",
      "bold",
      `${GSTATIC}/notosansjp/v56/-F6jfjtqLzI2JPCgQBnw7HFyzSD-AsregP8VFPYk75s.ttf`,
      5_319_680
    ),
  },
  {
    id: "noto-sans-sc",
    label: "Noto Sans Simplified Chinese",
    scripts: ["han"],
    licence: "OFL-1.1",
    class: "sans",
    regular: face(
      "noto-sans-sc",
      "regular",
      `${GSTATIC}/notosanssc/v40/k3kCo84MPvpLmixcA63oeAL7Iqp5IZJF9bmaG9_FnYw.ttf`,
      10_540_644
    ),
    bold: face(
      "noto-sans-sc",
      "bold",
      `${GSTATIC}/notosanssc/v40/k3kCo84MPvpLmixcA63oeAL7Iqp5IZJF9bmaGzjCnYw.ttf`,
      10_530_408
    ),
  },
  {
    id: "noto-sans-tc",
    label: "Noto Sans Traditional Chinese",
    scripts: ["han"],
    licence: "OFL-1.1",
    class: "sans",
    regular: face(
      "noto-sans-tc",
      "regular",
      `${GSTATIC}/notosanstc/v39/-nFuOG829Oofr2wohFbTp9ifNAn722rq0MXz76Cy_Co.ttf`,
      7_090_820
    ),
    bold: face(
      "noto-sans-tc",
      "bold",
      `${GSTATIC}/notosanstc/v39/-nFuOG829Oofr2wohFbTp9ifNAn722rq0MXz70e1_Co.ttf`,
      7_085_600
    ),
  },
  {
    id: "noto-sans-kr",
    label: "Noto Sans Korean",
    scripts: ["hangul", "han"],
    licence: "OFL-1.1",
    class: "sans",
    regular: face(
      "noto-sans-kr",
      "regular",
      `${GSTATIC}/notosanskr/v39/PbyxFmXiEBPT4ITbgNA5Cgms3VYcOA-vvnIzzuoyeLQ.ttf`,
      6_163_256
    ),
    bold: face(
      "noto-sans-kr",
      "bold",
      `${GSTATIC}/notosanskr/v39/PbyxFmXiEBPT4ITbgNA5Cgms3VYcOA-vvnIzzg01eLQ.ttf`,
      6_159_248
    ),
  },
  {
    id: "noto-serif-jp",
    label: "Noto Serif Japanese",
    scripts: ["kana", "han"],
    licence: "OFL-1.1",
    class: "serif",
    regular: face(
      "noto-serif-jp",
      "regular",
      `${GSTATIC}/notoserifjp/v33/xn71YHs72GKoTvER4Gn3b5eMRtWGkp6o7MjQ2bwxOubA.ttf`,
      7_477_960
    ),
    bold: face(
      "noto-serif-jp",
      "bold",
      `${GSTATIC}/notoserifjp/v33/xn71YHs72GKoTvER4Gn3b5eMRtWGkp6o7MjQ2bzWPebA.ttf`,
      7_472_676
    ),
  },
  {
    id: "noto-serif-sc",
    label: "Noto Serif Simplified Chinese",
    scripts: ["han"],
    licence: "OFL-1.1",
    class: "serif",
    regular: face(
      "noto-serif-sc",
      "regular",
      `${GSTATIC}/notoserifsc/v35/H4cyBXePl9DZ0Xe7gG9cyOj7uK2-n-D2rd4FY7SCqyWv.ttf`,
      14_780_348
    ),
    bold: face(
      "noto-serif-sc",
      "bold",
      `${GSTATIC}/notoserifsc/v35/H4cyBXePl9DZ0Xe7gG9cyOj7uK2-n-D2rd4FY7RlrCWv.ttf`,
      14_779_260
    ),
  },
  {
    id: "noto-serif-tc",
    label: "Noto Serif Traditional Chinese",
    scripts: ["han"],
    licence: "OFL-1.1",
    class: "serif",
    regular: face(
      "noto-serif-tc",
      "regular",
      `${GSTATIC}/notoseriftc/v36/XLYzIZb5bJNDGYxLBibeHZ0BnHwmuanx8cUaGX9aMOpD.ttf`,
      9_929_552
    ),
    bold: face(
      "noto-serif-tc",
      "bold",
      `${GSTATIC}/notoseriftc/v36/XLYzIZb5bJNDGYxLBibeHZ0BnHwmuanx8cUaGX-9N-pD.ttf`,
      9_932_316
    ),
  },
  {
    id: "noto-serif-kr",
    label: "Noto Serif Korean",
    scripts: ["hangul", "han"],
    licence: "OFL-1.1",
    class: "serif",
    regular: face(
      "noto-serif-kr",
      "regular",
      `${GSTATIC}/notoserifkr/v31/3JnoSDn90Gmq2mr3blnHaTZXbOtLJDvui3JOncjmeM52.ttf`,
      14_045_780
    ),
    bold: face(
      "noto-serif-kr",
      "bold",
      `${GSTATIC}/notoserifkr/v31/3JnoSDn90Gmq2mr3blnHaTZXbOtLJDvui3JOncgBf852.ttf`,
      14_049_420
    ),
  },
];

const BY_ID = new Map(FONT_ASSETS.map((a) => [a.id, a]));

/** The catalogue entry for a family, or `undefined` for an id it does not list. */
export const fontAsset = (id: FontFamilyId): FontAsset | undefined => BY_ID.get(id);

/**
 * The file for a family in a style, falling back to what it has: bold italic
 * to bold, italic to regular, bold to regular.
 */
export function fontFile(id: FontFamilyId, weight: FontWeight): FontFile | undefined {
  const asset = BY_ID.get(id);
  if (!asset) return undefined;
  switch (weight) {
    case "boldItalic":
      return asset.boldItalic ?? asset.bold ?? asset.regular;
    case "italic":
      return asset.italic ?? asset.regular;
    case "bold":
      return asset.bold ?? asset.regular;
    default:
      return asset.regular;
  }
}

/** True when a real bold face exists, so bold need not be synthesised. */
export function hasRealBold(id: FontFamilyId): boolean {
  return BY_ID.get(id)?.bold !== undefined;
}

/** True when a real italic exists, so italic need not be slanted by hand. */
export function hasRealItalic(id: FontFamilyId): boolean {
  return BY_ID.get(id)?.italic !== undefined;
}

/**
 * Preferred family per script.
 *
 * Han is the one genuinely ambiguous case: a Chinese character is written
 * differently in Japan, mainland China, Taiwan and Korea, and no amount of
 * looking at the code point tells you which. We default to Simplified Chinese,
 * which is the larger population, and take a language hint when the caller has
 * one.
 */
const PREFERRED: Readonly<Record<Script, FontFamilyId>> = {
  latin: "noto-sans",
  cyrillic: "noto-sans",
  greek: "noto-sans",
  common: "noto-sans",
  arabic: "noto-sans-arabic",
  hebrew: "noto-sans-hebrew",
  devanagari: "noto-sans-devanagari",
  bengali: "noto-sans-bengali",
  gurmukhi: "noto-sans-gurmukhi",
  gujarati: "noto-sans-gujarati",
  oriya: "noto-sans-oriya",
  tamil: "noto-sans-tamil",
  telugu: "noto-sans-telugu",
  kannada: "noto-sans-kannada",
  malayalam: "noto-sans-malayalam",
  sinhala: "noto-sans-sinhala",
  thai: "noto-sans-thai",
  lao: "noto-sans-lao",
  khmer: "noto-sans-khmer",
  myanmar: "noto-sans-myanmar",
  georgian: "noto-sans-georgian",
  armenian: "noto-sans-armenian",
  ethiopic: "noto-sans-ethiopic",
  han: "noto-sans-sc",
  kana: "noto-sans-jp",
  hangul: "noto-sans-kr",
};

/** Language tags that pin the Han family, so a hint can override the default. */
const HAN_BY_LANGUAGE: Readonly<Record<string, FontFamilyId>> = {
  ja: "noto-sans-jp",
  ko: "noto-sans-kr",
  "zh-tw": "noto-sans-tc",
  "zh-hk": "noto-sans-tc",
  "zh-hant": "noto-sans-tc",
  zh: "noto-sans-sc",
  "zh-cn": "noto-sans-sc",
  "zh-hans": "noto-sans-sc",
};

/** What a face set in place of a run's own has to match, as far as the document says. */
export type FaceWish = {
  readonly class: FontClass;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly metricsOf?: MetricsOf;
  /** Where Han characters are from, when something says so. */
  readonly languageHint?: string;
};

const SERIF_CJK: Partial<Record<FontFamilyId, FontFamilyId>> = {
  "noto-sans-jp": "noto-serif-jp",
  "noto-sans-sc": "noto-serif-sc",
  "noto-sans-tc": "noto-serif-tc",
  "noto-sans-kr": "noto-serif-kr",
};

/**
 * The catalogue face for letters of `script` set in place of a run's own.
 *
 * The same build — serif, sans or monospaced — and the same weight and slant,
 * where the family has them: a word re-set in Noto Sans in the middle of a
 * Times paragraph reads as a correction pasted on. For Arial, Times New Roman
 * and Courier New, a face made to their letter widths, so the word takes the
 * room it had. The weight asked for is answered as asked; `fontFile` falls
 * back to what the family actually has.
 */
export function resolveFace(
  script: Script,
  wish: FaceWish
): { family: FontFamilyId; weight: FontWeight } {
  const latinLike =
    script === "latin" ||
    script === "cyrillic" ||
    script === "greek" ||
    script === "common";
  let family: FontFamilyId;
  if ((latinLike || script === "hebrew") && wish.metricsOf) {
    family =
      wish.metricsOf === "arial"
        ? "arimo"
        : wish.metricsOf === "times"
          ? "tinos"
          : "cousine";
  } else if (latinLike) {
    family =
      wish.class === "serif"
        ? "noto-serif"
        : wish.class === "mono"
          ? "noto-sans-mono"
          : "noto-sans";
  } else {
    // Urdu is set in Naskh, even where the document's face is a Nastaliq:
    // fontkit's layout of Noto Nastaliq Urdu runs out of memory on any two
    // joined letters, and an export that crashes the tab is worse than a
    // word in the other Arabic style.
    const sans = resolveFamily(script, wish.languageHint);
    family = wish.class === "serif" ? (SERIF_CJK[sans] ?? sans) : sans;
  }
  const weight: FontWeight = wish.bold
    ? wish.italic
      ? "boldItalic"
      : "bold"
    : wish.italic
      ? "italic"
      : "regular";
  return { family, weight };
}

/**
 * The family new text in `script` is set in. Han, kana and Hangul take a
 * language hint (`ja`, `ko`, `zh-TW`, …), because the code point does not say
 * whose characters they are; with none, Han is set as Simplified Chinese.
 */
export function resolveFamily(script: Script, languageHint?: string): FontFamilyId {
  if ((script === "han" || script === "kana" || script === "hangul") && languageHint) {
    const pinned = HAN_BY_LANGUAGE[languageHint.toLowerCase()];
    if (pinned) return pinned;
  }
  return PREFERRED[script];
}

// ---------------------------------------------------------------------------
// The zero-download path
// ---------------------------------------------------------------------------

/**
 * Characters the 14 fonts every PDF reader already has can encode.
 *
 * Worth keeping, and worth keeping exact. A document whose new text is plain
 * English embeds nothing, downloads nothing and adds a few hundred bytes to the
 * file — and that is the overwhelmingly common case. The moment one character
 * falls outside this set the whole text element moves to an embedded font,
 * because mixing the two inside one run would need two font resources and give
 * the two halves visibly different shapes.
 */
const WIN_ANSI_EXTRA = new Set<number>([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039,
  0x0152, 0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122,
  0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
]);

/**
 * Whether one code point has a WinAnsi code, so the standard 14 fonts can draw
 * it with nothing embedded. Tab, line feed and carriage return count as yes.
 */
export function winAnsiCanEncode(codePoint: number): boolean {
  if (codePoint === 0x0a || codePoint === 0x0d || codePoint === 0x09) return true;
  if (codePoint >= 0x20 && codePoint <= 0x7e) return true;
  if (codePoint >= 0xa0 && codePoint <= 0xff) return true;
  return WIN_ANSI_EXTRA.has(codePoint);
}

/**
 * Whether every character of `text` has a WinAnsi code. True means the text
 * can stay on the standard 14 fonts: nothing to download, nothing to embed.
 */
export function winAnsiCovers(text: string): boolean {
  for (const character of text) {
    if (!winAnsiCanEncode(character.codePointAt(0) ?? 0)) return false;
  }
  return true;
}

/**
 * The font files a string needs, empty when the built-in fonts suffice.
 *
 * Used by the editor to fetch ahead of time and to tell the user what a piece
 * of text is about to cost. `common` never contributes a family of its own —
 * punctuation rides along with whatever surrounds it.
 */
export function familiesFor(text: string, languageHint?: string): FontFamilyId[] {
  if (winAnsiCovers(text)) return [];
  const needed = new Set<FontFamilyId>();
  for (const script of scriptsIn(text)) {
    needed.add(resolveFamily(script, languageHint));
  }
  // Text with no script at all — only symbols and punctuation, some of them
  // outside WinAnsi ("→", "№") — reaches here with nothing needed. (Polish or
  // Vietnamese report `latin`, which resolves to Noto Sans above.)
  if (needed.size === 0) needed.add("noto-sans");
  return [...needed];
}

/** Bytes to fetch for a string at a weight, given what is already loaded. */
export function downloadCostOf(
  families: readonly FontFamilyId[],
  alreadyLoaded: ReadonlySet<FontFamilyId> = new Set(),
  weight: FontWeight = "regular"
): number {
  return families
    .filter((id) => !alreadyLoaded.has(id))
    .reduce((sum, id) => sum + (fontFile(id, weight)?.bytes ?? 0), 0);
}
