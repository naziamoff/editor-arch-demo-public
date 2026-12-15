import {
  type Matrix,
  type Redaction,
  type TextEdit,
  type TextLayout,
  type TextStyleEdit,
} from "./model";
import { type FontEncoding, type Splice, type Token } from "../pdf-syntax";
import { type Script } from "../text-shaping";

/**
 * One content stream of the page being rewritten: the page's own (`id`
 * "page") or a Form XObject reachable from it, as decoded (unfiltered)
 * bytes. The rewriter only reads and splices these bytes; writing a changed
 * stream back — copy-on-write for a form other pages may share — is the
 * caller's job.
 */
export type RewriteStream = {
  /** "page", or the path of resource names that reaches this form. */
  readonly id: string;
  readonly content: Uint8Array;
  /** The fonts in *this* stream's resource dictionary. Forms carry their own. */
  readonly fonts: ReadonlyMap<string, FontEncoding>;
  /**
   * CTM in force where this stream is invoked. For a form, left out, it is
   * worked out from where the page draws it (`Do`) and `matrix`.
   */
  readonly ctm?: Matrix;
  /** A form's own /Matrix, from its space to the space it is drawn in. */
  readonly matrix?: Matrix;
  /** Other ids the same form is reached by. */
  readonly aliases?: readonly string[];
  /**
   * A form with no resources of its own: the names it draws are its
   * parent's, and are found under the parent's id.
   */
  readonly inherits?: boolean;
};

export type TextSlot = {
  readonly streamId: string;
  readonly token: Token;
  readonly instructionIndex: number;
  readonly fontName: string;
  readonly fontSize: number;
  readonly text: string;
  readonly textStart: number;
  readonly textEnd: number;
  /**
   * The text line matrix in force when this operand was shown: where the
   * line starts, and how text space maps to the page. Everything needed to
   * put a new line directly under this one.
   */
  readonly tlm: Matrix;
  /**
   * The graphics and text state in force, for restyling.
   *
   * A restyle writes new operators before the show and puts these back after
   * it. They have to be *recorded* rather than assumed, because `q`/`Q` cannot
   * be used to bracket them: those are forbidden between `BT` and `ET`, so the
   * only way to leave the stream as it was for whatever follows is to know
   * what it was and write it again. `fill` is the operands and operator
   * exactly as the stream spelled them, so a CMYK page comes back CMYK.
   */
  readonly charSpacing: number;
  readonly rise: number;
  readonly fill: string;
  /**
   * The CTM in force, and the horizontal scaling (`Tz`, as a fraction).
   *
   * A restyle is asked for in *points* — 18pt, 2pt of spacing, an 18pt indent
   * — and the operators it writes take *text space* units. The two are the
   * same only when neither the text matrix nor the CTM scales anything. That
   * is true of most Word and LaTeX output and false of everything macOS
   * Quartz writes, which sets `/F1 1 Tf` and carries the size in the matrix:
   * there, "18pt" written straight into `Tf` rendered at 216pt. Both are
   * recorded so `styleOperators` can convert.
   */
  readonly ctm: Matrix;
  readonly horizontalScale: number;
  /** Word spacing (`Tw`), added to every single-byte space shown. */
  readonly wordSpacing: number;
  /**
   * Whether this text can be placed on the page at all. False for a form
   * drawn from nowhere this scan saw, or under a name it met too late: its
   * text could then be anywhere.
   */
  readonly placed: boolean;
  /**
   * For a form drawn in several places: each of them. `ctm` is then in the
   * form's own space, and the text is at `ctm` times each of these.
   */
  readonly bases?: readonly Matrix[];
};

/**
 * Why `rewriteContent` refused a page. `reason` is one fixed sentence per
 * cause — the text is not in any stream, no face has a glyph for it, two
 * edits overlap, a redaction found nothing. `detail`, when present, names
 * the font, the instruction (`streamId#index`) or the text concerned (its
 * first 40 characters, JSON-quoted).
 */
export type RewriteFailure = {
  /** The same cause as `reason`, as a stable code callers can branch on and report. */
  readonly code: RewriteFailureCode;
  readonly reason: string;
  readonly detail?: string;
  /** The resource name of the font concerned, when the cause is about a font. */
  readonly fontName?: string;
};

export type RewriteFailureCode =
  | "no-glyph"
  | "no-text-operand"
  | "fallback-in-quote-operator"
  | "text-not-found"
  | "redaction-target-not-found"
  | "edits-overlap"
  | "internal";

/**
 * One `TextEdit` as written, in the order of `RewriteInput.edits`: its text
 * before and after, the resource name of the font its match starts in, and
 * whether the document's font could not write it in place, so it was re-set
 * piece by piece — usually because the font lacks a letter and part of it
 * went to the standard fallback or a substitute face.
 */
export type AppliedEdit = {
  readonly before: string;
  readonly after: string;
  readonly fontName: string;
  readonly usedFallbackFont: boolean;
};

/**
 * What `rewriteContent` returns, all or nothing. On success every edit and
 * redaction was placed, `streams` holds new bytes for the streams that
 * changed (keyed by `RewriteStream.id`), and the other fields say what the
 * caller still has to do outside the streams. On failure there are no new
 * bytes at all: the page is refused whole.
 */
export type RewriteOutcome =
  | {
      readonly ok: true;
      /** Only the streams that actually changed. */
      readonly streams: ReadonlyMap<string, Uint8Array>;
      /** One entry per input edit, in order. */
      readonly applied: readonly AppliedEdit[];
      /**
       * The fallback resource names the new bytes may use (`fallbackFontName`,
       * or what `fallbackFor` returned); the caller registers a font under
       * each. Empty when no edit needed the fallback path.
       */
      readonly fallbackFontsUsed: readonly string[];
      /**
       * The images a redaction took off the page: the draw is gone from the
       * stream, and the caller takes the image itself out of that stream's
       * resources, or its data would still be in the file.
       */
      readonly removedImages: readonly {
        readonly streamId: string;
        readonly name: string;
      }[];
      /**
       * Named property lists (`/Span /MC0 BDC`) around removed glyphs: the
       * caller takes their spoken text out of the stream's /Properties.
       */
      readonly markedLists: readonly {
        readonly streamId: string;
        readonly name: string;
      }[];
      /**
       * Runs whose style change could not be placed, by run id.
       *
       * Reported rather than thrown: a style that cannot be found is a
       * cosmetic loss on one run, where a *text* edit that cannot be found
       * means the page no longer says what the user thinks it says. The two
       * deserve different answers, and this is the milder one.
       */
      readonly stylesUnresolved: readonly string[];
    }
  | { readonly ok: false; readonly failure: RewriteFailure };

/**
 * Everything one page's rewrite needs: its streams, the edits, style changes
 * and redactions on it, and synchronous callbacks that name and encode faces
 * the document lacks. Anything that has to be fetched or embedded is done by
 * the caller before the call — see `SubstituteFaces` in pdf-compose for the
 * two-pass pattern.
 */
export type RewriteInput = {
  /**
   * The page's own stream and every form reachable from it. Text in a stream
   * left out is never found, so it can be neither edited nor redacted.
   */
  readonly streams: readonly RewriteStream[];
  /**
   * Text changes, each found by its `before` text in the streams. The run
   * id only chooses between several matches of the same text.
   */
  readonly edits: readonly TextEdit[];
  /** Style changes to runs the document already had. See `restyleSlots`. */
  readonly styles?: readonly TextStyleEdit[];
  /**
   * True redactions: each target string is taken out where its region marks
   * it (`occurrencesIn`), and any image under the region goes too.
   */
  readonly redactions: readonly Redaction[];
  /**
   * The resource name written in `Tf` for letters the run's face lacks and the
   * standard fallback can show. The caller registers a standard font under it
   * (and under each name `fallbackFor` returns); see `fallbackFontsUsed`.
   */
  readonly fallbackFontName: string;
  /**
   * The fallback face for a run in `fontName`, as a resource name — one of
   * the same weight and slant, so a missing capital in an italic line is not
   * set upright. Absent, every run falls back to `fallbackFontName`.
   */
  readonly fallbackFor?: (fontName: string) => string;
  /**
   * `text` as bytes for the fallback face — WinAnsi, for a standard font — or
   * null when that face cannot show one of its characters.
   */
  readonly encodeFallback: (text: string) => Uint8Array | null;
  /**
   * Told each time letters of a run in `fontName` are actually written in the
   * standard fallback face: the text is in, but not in the document's own
   * face. Not told for a substitute face, which is matched to the run's own.
   */
  readonly onFallback?: (fontName: string) => void;
  /**
   * Sets text that neither the document's face nor the standard fallback
   * can: in a face that has its letters, chosen by `script` and matched to
   * the run's own face (`fontName`, in the stream being written), and shaped
   * — Arabic joined, Devanagari reordered, Khmer stacked — in the order it is
   * drawn, left to right. Handed text in reading order.
   *
   * Absent, such text cannot be written and the edit is reported; null for
   * text the caller has no face for, which is reported the same way.
   */
  readonly substitute?: (
    text: string,
    script: Script,
    fontName: string,
    /** The size and rise in force, and the space to add after each space. */
    at: { readonly size: number; readonly rise: number; readonly spaceEm: number }
  ) => {
    /** The face's name in the stream's resources. */
    readonly font: string;
    /** What shows the text with that face selected: `TJ`s, and `Ts` around raised marks. */
    readonly operators: string;
  } | null;
  /**
   * The resource name for a face the document does not have, by family and
   * weight. Returns null when the caller cannot supply one, in which case the
   * run keeps the face it had and the change is reported as unapplied rather
   * than silently dropped.
   */
  readonly resolveFont?: (
    family: string,
    bold: boolean,
    italic: boolean
  ) => string | null;
  /**
   * How to write characters in a face `resolveFont` named.
   *
   * A change of face changes what the codes mean: a subset font's `<0035>` is
   * "R" to it and "5" to Helvetica. Without an encoder, a restyle can only
   * write `Tf` in front of the old codes — right for a WinAnsi document and
   * nonsense for an Identity-H one — so the characters are re-encoded with
   * this wherever the two faces spell them differently.
   */
  readonly encoderFor?: (
    resourceName: string
  ) => ((text: string) => Uint8Array | null) | null;
};

export type Match = { readonly start: number; readonly end: number };

export type StreamSplice = Splice & { readonly streamId: string };

/** The new text for a contiguous stretch of operands inside one instruction. */
export type MutationGroup = {
  readonly streamId: string;
  readonly instructionIndex: number;
  /** In operand order, contiguous within the instruction. */
  readonly slots: readonly TextSlot[];
  readonly text: string;
  /** Index of the edit that produced it; -1 for a redaction. */
  readonly edit: number;
  /** How the edit lays its text out, when it spans lines or re-justifies. */
  readonly layout?: TextLayout;
  /**
   * Where each character of `text` came from: an original character by its
   * position in the page text (zero or more), or a character of the edit's
   * replacement by its index there, written `-1 - index`. The styled rebuild
   * sets each character by it, and a redaction finds its characters with it
   * inside text an edit rewrote.
   */
  readonly origins: readonly number[];
};
