/**
 * text-shaping (t0) — everything about arranging text that does not need a PDF.
 *
 * Three questions, answered without touching pdf-lib, pdf.js or the DOM:
 * which writing system is this, which way does it read, and where does each
 * piece go. The answers drive both the on-screen text box and the exported
 * file, which is the only way those two can agree.
 *
 * Glyph *shaping* — Arabic joining, Indic reordering, ligatures — is not here
 * and must not come here. fontkit does it from the font's own OpenType tables
 * inside pdf-lib's embedder, and reimplementing it would be both wrong and
 * enormous. What fontkit cannot do is decide the order of a mixed-direction
 * line, because that is a property of the paragraph; `bidi.ts` does that.
 *
 * This package imports nothing internal and has no runtime dependencies at all.
 */

export {
  breaksAnywhere,
  isComplexScript,
  isRtlScript,
  scriptOf,
  scriptsIn,
  segmentByScript,
  type Script,
  type ScriptRun,
} from "./script";

export {
  baseDirection,
  bidiClassOf,
  levelRuns,
  reorder,
  resolveLevels,
  visualOrder,
  visualSegments,
  type BidiClass,
  type BidiRun,
  type Direction,
  type VisualSegment,
} from "./bidi";

export {
  FONT_ASSETS,
  downloadCostOf,
  familiesFor,
  fontAsset,
  fontFile,
  hasRealBold,
  hasRealItalic,
  resolveFace,
  resolveFamily,
  winAnsiCanEncode,
  winAnsiCovers,
  type FontAsset,
  type FontFamilyId,
  type FontFile,
  type FaceWish,
  type FontClass,
  type FontWeight,
  type MetricsOf,
} from "./catalogue";

export { drawingOrder, orderEvidence, readingOrder } from "./reading-order";
export { substituteFace, type FaceTraits } from "./substitute-face";

export {
  breakOpportunities,
  fontFor,
  layoutText,
  mayEndLine,
  mayStartLine,
  wrapLines,
  type Align,
  type Layout,
  type LayoutLine,
  type LayoutOptions,
  type Measure,
  type PlacedRun,
  type ResolvedFont,
} from "./layout";
