import {
  resolveFace,
  type FontClass,
  type FontFamilyId,
  type FontWeight,
  type MetricsOf,
} from "./catalogue";
import { scriptsIn, type Script } from "./script";

/**
 * The catalogue face letters a document's own face lacks are set in — by the
 * export (`SubstituteFaces` in pdf-compose) and, drawing the same letters on
 * the page while they are edited, by the preview. One choice, so what is
 * seen while typing is the face the file gets.
 */

/** What can be told of a run's own face from the document. */
export type FaceTraits = {
  readonly name: string;
  readonly bold: boolean;
  readonly italic: boolean;
  /** The descriptor says serif, or fixed-pitch. */
  readonly serif?: boolean;
  readonly mono?: boolean;
};

/** The faces made to the letter widths of the three every office uses. */
const METRICS: readonly (readonly [RegExp, MetricsOf])[] = [
  [/arial|helvetica|arimo|liberation ?sans|nimbus ?sans/i, "arial"],
  [/times|tinos|liberation ?serif|nimbus ?rom/i, "times"],
  [/courier|cousine|liberation ?mono|nimbus ?mono/i, "courier"],
];

const MONO = /mono|courier|consol|menlo|monaco|code/i;
const SERIF =
  /serif|times|roman|georgia|garamond|cambria|minion|palatino|baskerville|antiqua|bodoni|didot|century|mincho|song|ming|batang|myeongjo|kaiti|fangsong/i;

/** Serif, sans or monospaced, by the descriptor where it says, else by the name. */
function classOf(traits: FaceTraits): FontClass {
  if (traits.mono || MONO.test(traits.name)) return "mono";
  // "Microsoft Sans Serif" is a sans.
  if (/sans/i.test(traits.name)) return "sans";
  return traits.serif || SERIF.test(traits.name) ? "serif" : "sans";
}

/**
 * Where a Chinese character is written, going by the face that set its
 * neighbours: a document in MS Mincho is Japanese, one in MingLiU is from
 * Taiwan or Hong Kong. The code point alone does not say.
 */
const HAN_BY_FACE: readonly (readonly [RegExp, string])[] = [
  [
    /mincho|gothic|meiryo|yu ?go|hiragino|kozuka|osaka|ms ?p?gothic|jp\b|-jp|japan/i,
    "ja",
  ],
  [/batang|gulim|dotum|gungsuh|malgun|nanum|kr\b|-kr|korea/i, "ko"],
  [/mingliu|pmingliu|jhenghei|kaiu|dfkai|tc\b|-tc|hk\b|-hk|big5/i, "zh-Hant"],
  [/simsun|simhei|yahei|fangsong|kaiti|sc\b|-sc|gb/i, "zh-Hans"],
];

/**
 * The face a piece of text in `script` is set in, when the run's own face —
 * whose `traits` the document tells — has none of its letters: built like
 * the run's (serif, sans or monospaced; its weight and slant), made to
 * Arial's, Times New Roman's or Courier New's letter widths where it is one
 * of them, and for Han, from where the run's face says it is written.
 */
export function substituteFace(
  text: string,
  script: Script,
  traits: FaceTraits
): { readonly family: FontFamilyId; readonly weight: FontWeight } {
  let hint: string | undefined;
  if (script === "han") {
    const scripts = scriptsIn(text);
    hint = scripts.includes("kana")
      ? "ja"
      : scripts.includes("hangul")
        ? "ko"
        : HAN_BY_FACE.find(([pattern]) => pattern.test(traits.name))?.[1];
  }
  const metricsOf = METRICS.find(([pattern]) => pattern.test(traits.name))?.[1];
  return resolveFace(script === "common" ? "latin" : script, {
    class: classOf(traits),
    bold: traits.bold,
    italic: traits.italic,
    ...(metricsOf ? { metricsOf } : {}),
    ...(hint ? { languageHint: hint } : {}),
  });
}
