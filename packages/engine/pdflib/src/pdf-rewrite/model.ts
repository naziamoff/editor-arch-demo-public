/**
 * The part of vector-pdf's `doc-model` that the rewriter speaks: geometry, text edits, styles and
 * redactions. Copied verbatim (types.ts and marked-line.ts) so `pdf-rewrite` stays as it was written.
 */

export type TextRunId = string & { readonly __brand: "TextRunId" };
export type RedactionId = string & { readonly __brand: "RedactionId" };

/** [a, b, c, d, e, f] — the PDF/PostScript affine matrix convention. */
export type Matrix = readonly [number, number, number, number, number, number];

/** In PDF user space points, origin bottom-left, as the page itself uses. */
export type Rect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

/**
 * A committed change to an existing text run. The rewriter replaces exactly
 * these runs' text-showing operators and leaves every other operator alone.
 */
export type TextEdit = {
  readonly runId: TextRunId;
  readonly before: string;
  readonly after: string;
  /**
   * How `after` is set when it no longer fits the line it replaces.
   *
   * `after` may hold "\n" between lines: the first replaces the original
   * line, the rest follow it down the page at `leadingEm` times the rendered
   * font size. `spaceAdjustEm[i]` is the space added at every word gap of
   * line `i`, in em. Absent for the plain replacement of one line's text.
   */
  readonly layout?: TextLayout;
};

export type TextLayout = {
  readonly leadingEm: number;
  readonly spaceAdjustEm: readonly number[];
};

/**
 * How an existing run is *set*, as opposed to what it says. `null` clears a
 * property; a missing key leaves it alone.
 */
export type TextStyle = {
  readonly fontFamily?: string | null;
  readonly bold?: boolean | null;
  readonly italic?: boolean | null;
  /** Rendered size in points. */
  readonly size?: number | null;
  readonly color?: string | null;
  /** Extra space between characters, in points — the `Tc` operand. */
  readonly letterSpacing?: number | null;
  /** Baseline shift in points: positive raises. */
  readonly rise?: number | null;
  /** Horizontal shift of the line's origin, in points. */
  readonly offsetX?: number | null;
  /** Vertical shift of the line's origin, in points. Positive moves it up. */
  readonly offsetY?: number | null;
};

/** A committed style change to one existing run, found by its `text`. */
export type TextStyleEdit = {
  readonly runId: TextRunId;
  readonly text: string;
  readonly style: TextStyle;
  readonly spans?: readonly TextStyleSpan[];
};

export type TextStyleSpan = {
  readonly start: number;
  readonly end: number;
  readonly style: TextStyle;
};

/** A true redaction: the target runs are removed from the content stream. */
export type Redaction = {
  readonly id: RedactionId;
  readonly region: Rect;
  readonly targetRunIds: readonly TextRunId[];
  readonly targetText: readonly string[];
  readonly markColor: string;
  readonly turned?: boolean;
};

/**
 * Whether text standing on `baseline`, `size` tall, is on the line a
 * redaction marks: its baseline no lower than the box's bottom and its top no
 * higher than the box's top, give or take a hair.
 */
export function onMarkedLine(baseline: number, size: number, region: Rect): boolean {
  const pad = Math.min(2, region.height * 0.15);
  const top = baseline + Math.min(Math.max(size, 0), region.height);

  return baseline >= region.y - pad && top <= region.y + region.height + pad;
}
