import {
  BlendMode,
  LineCapStyle,
  LineJoinStyle,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFString,
  PDFTextField,
  StandardFontEmbedder,
  StandardFonts,
  concatTransformationMatrix,
  rectangle,
  setLineWidth,
  setStrokingRgbColor,
  stroke,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setLineJoin,
  type PDFDropdown,
  type PDFField,
  type PDFObject,
  type PDFRadioGroup,
  type PDFPage as PdfLibPage,
  type PDFRef,
  degrees,
} from "pdf-lib";
import type {
  DateFormat,
  DocumentWriter,
  ExportPage,
  FormField,
  FormFieldsByPageId,
  PageText,
  PaintByPageId,
  PaintCommand,
  Rgb,
} from "@editor/engine-contract/document-writer";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import type { ObjectBounds, PageId, Point } from "@editor/engine-contract/page";
import type { PdfSource, PdfSourcePage } from "@editor/engine-contract/pdf-source";
import { rewriteContent, type RewriteInput, type RewriteStream } from "./pdf-rewrite";
import type { TextEdit, TextRunId } from "./pdf-rewrite/model";
import { encodeLiteralString, encodeWinAnsi, latin1Bytes } from "./pdf-syntax";
import { writePageContent } from "./content-stream-io";
import { collectStreams, writeForms, type FormPlace } from "./page-rewrite/page-streams";
import { fallbackFace } from "./page-rewrite/standard-faces";
import { copyBytes } from "./copy-bytes";
import { arrangeExportPages } from "./arrange-export-pages";
import { EngineError } from "./engine-error";
import { loadPdfWithFault } from "./load-pdf-with-fault";
import { encryptWithPassword } from "./pdf-encryption/encrypt-pdf";
import { createFontBook, showInFace, type FontBook, type LoadFont } from "./fonts/font-book";
import {
  fontFile,
  layoutText,
  scriptsIn,
  substituteFace,
  winAnsiCovers,
  type FontFile,
  type Measure,
  type ResolvedFont,
  type Script,
} from "./text-shaping";

/** Resource names the writer adds to a page: the face added text is set in, and fallbacks for missing glyphs. */
const OVERLAY_FONT_NAME = "EdOverlay";
const FALLBACK_FONT_NAME = "EdFallback";
const OVERLAY_FACE = StandardFonts.Helvetica;
const LINE_HEIGHT_FACTOR = 1.2;

/** pdf-lib types this with an enum from its internal standard-fonts package; the string values match StandardFonts. */
type StandardFontName = Parameters<typeof StandardFontEmbedder.for>[0];

const overlayMetrics = StandardFontEmbedder.for(OVERLAY_FACE as unknown as StandardFontName);

/** The page box pdf.js lays the page out in: user space → view space is a flip inside this box. */
interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A run the file already has, as the reader reported it. Its text is how the rewriter finds it in the stream. */
interface SourceRun {
  text: string;
  ordinal: number;
  position: Point;
  width: number;
  height: number;
  /** Degrees clockwise about `position`, as the reader saw it; 0 for upright text. */
  rotation: number;
}

/** One piece of text a rebuild sets: a `PageText` with the file run it names looked up. */
interface TextEntry {
  /** Null for text added in the editor; it lives only in the overlay. */
  source: SourceRun | null;
  text: string;
  fontSize: number;
  position: Point;
  /** Degrees clockwise about `position`; 0 for upright text. */
  rotation: number;
}

interface PageBase {
  streams: RewriteStream[];
  forms: Map<string, FormPlace>;
  /** The page's own /Resources and /Contents entries as loaded, so every rebuild starts from the original. */
  resourcesEntry: PDFObject | undefined;
  contentsEntry: PDFObject | undefined;
}

interface PageState {
  pageId: PageId;
  pageIndex: number;
  view: ViewBox;
  pdfLibPage: PdfLibPage;
  base: PageBase;
  /** The file's own runs, as the reader reported them; `PageText.sourceIndex` points into this list. */
  sourceRunList: SourceRun[];
  /** Objects the last rebuild registered; the next rebuild drops them so edits don't pile up in the file. */
  ownedRefList: PDFRef[];
}

interface WriterState {
  pdfLibDoc: PDFDocument;
  fontBook: FontBook;
  currentBytes: Uint8Array;
  pageByIndex: PageState[];
  faceRefByName: Map<string, PDFRef>;
  onDegraded?: (degradation: EngineDegradation) => void;
}

export interface OpenPdflibWriterOptions {
  bytes: Uint8Array;
  /** Text runs as the reader sees them. Without it the writer knows no existing text, only what is added. */
  source?: PdfSource;
  /**
   * Gets a catalogue font for text the document's fonts and the standard faces cannot show (Cyrillic,
   * Polish, Arabic, CJK…). Without it such text is refused with `font-unavailable`.
   */
  loadFont?: LoadFont;
  /**
   * Told after a page is rebuilt worse than asked (see `EngineDegradationCode`): the change is in, nothing is
   * thrown. Called once per font that fell back, per rebuild.
   */
  onDegraded?: (degradation: EngineDegradation) => void;
}

function pageIndexForId(pageId: PageId): number {
  const match = /^page-(\d+)$/.exec(pageId);

  if (match === null || match[1] === undefined) {
    throw new EngineError("page-not-found", { message: `invalid pageId: ${pageId}` });
  }

  return Number.parseInt(match[1], 10) - 1;
}

/** A number as PDF wants it: no exponent, no trailing zeros, never "-0". */
function fmt(n: number): string {
  const text = n.toFixed(4).replace(/\.?0+$/, "");

  return text === "-0" || text === "" ? "0" : text;
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
}

/** A rough width for text whose face is not loaded yet: what the editor sees before the first commit. */
function estimateWidth(text: string, fontSize: number): number {
  return [...text].length * fontSize * 0.55;
}

function standardWidth(text: string, fontSize: number): number {
  try {
    return overlayMetrics.widthOfTextAtSize(text, fontSize);
  } catch {
    return estimateWidth(text, fontSize);
  }
}

/**
 * The catalogue file for one overlay run that the standard face cannot show. Chosen as for an edit to a Helvetica
 * run (`substituteFace`), not by `layoutText`'s own pick: Cyrillic next to Helvetica Latin is set in Arimo, made
 * to Helvetica's widths, rather than in Noto Sans.
 */
function overlayFileOf(text: string, font: ResolvedFont): FontFile | undefined {
  if (font.kind === "standard") return undefined;

  const script = scriptsIn(text)[0] ?? "latin";
  const { family, weight } = substituteFace(text, script, { name: OVERLAY_FACE, bold: font.bold, italic: font.italic });

  return fontFile(family, weight);
}

/** Widths as the overlay sets text: the standard face, or the catalogue face once it is embedded. */
function overlayMeasure(state: WriterState): Measure {
  return (text, font, size) => {
    const file = overlayFileOf(text, font);

    if (file === undefined) return standardWidth(text, size);

    return state.fontBook.faceOf(file)?.font.widthOfTextAtSize(text, size) ?? estimateWidth(text, size);
  };
}

function overlayLayout(text: string, fontSize: number, measure: Measure) {
  return layoutText(text, { size: fontSize, lineHeight: fontSize * LINE_HEIGHT_FACTOR }, measure);
}

type WidthOf = (text: string, fontSize: number) => number;

function overlayWidthOf(state: WriterState): WidthOf {
  const measure = overlayMeasure(state);

  return (text, fontSize) => overlayLayout(text, fontSize, measure).width;
}

/** Moved or turned away from where the file draws it: the file's operator can no longer show it. */
function isMoved(entry: TextEntry): boolean {
  return (
    entry.source !== null &&
    (!samePoint(entry.position, entry.source.position) || normalDegrees(entry.rotation) !== normalDegrees(entry.source.rotation))
  );
}

function normalDegrees(degrees: number): number {
  return ((Math.round(degrees) % 360) + 360) % 360;
}

/**
 * The matrix that turns `degrees` clockwise as seen about a point in the PDF's user space, where y grows up and
 * clockwise is a negative angle. Rounded, so a quarter turn writes 0 and not 6.1e-17, which a PDF number cannot spell.
 */
function turnMatrixAbout(degrees: number, x: number, y: number): [number, number, number, number, number, number] {
  const radians = (-degrees * Math.PI) / 180;
  const cos = Math.round(Math.cos(radians) * 1e6) / 1e6;
  const sin = Math.round(Math.sin(radians) * 1e6) / 1e6;

  return [cos, sin, -sin, cos, x - cos * x + sin * y, y - sin * x - cos * y];
}

/** Drawn by the overlay rather than by the file's own operators: added text, and file text moved elsewhere. */
function isOverlay(entry: TextEntry): boolean {
  return entry.source === null || isMoved(entry);
}

function textBounds(entry: TextEntry, widthOf: WidthOf): ObjectBounds {
  const source = entry.source;

  if (source === null || isMoved(entry)) {
    return {
      width: Math.max(1, widthOf(entry.text, entry.fontSize)),
      height: Math.max(1, Math.round(entry.fontSize * LINE_HEIGHT_FACTOR)),
    };
  }

  if (entry.text === source.text) return { width: source.width, height: source.height };

  // The file's face is not measurable here; scale the reader's width by how the text's length changed.
  const ratio = widthOf(entry.text, 1000) / Math.max(1, widthOf(source.text, 1000));

  return { width: Math.max(1, source.width * ratio), height: source.height };
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;

  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }

  return out;
}

async function refreshCurrentBytes(state: WriterState): Promise<void> {
  state.fontBook.beforeSave();
  state.currentBytes = copyBytes(await state.pdfLibDoc.save());
}

/** Standard faces are embedded once per document, however many pages and rebuilds use them. */
async function ensureFace(state: WriterState, face: string): Promise<PDFRef> {
  let ref = state.faceRefByName.get(face);

  if (ref === undefined) {
    ref = (await state.pdfLibDoc.embedFont(face)).ref;
    state.faceRefByName.set(face, ref);
  }

  return ref;
}

function baseFontOf(page: PageState, fontName: string): string {
  for (const stream of page.base.streams) {
    if (!stream.fonts.has(fontName)) continue;

    const resources = stream.id === "page"
      ? page.pdfLibPage.node.Resources()
      : page.base.forms.get(stream.id)?.stream.dict.lookup(PDFName.of("Resources"));
    const fonts = resources instanceof PDFDict ? resources.lookup(PDFName.of("Font")) : undefined;
    const font = fonts instanceof PDFDict ? fonts.lookup(PDFName.of(fontName)) : undefined;
    const baseFont = font instanceof PDFDict ? font.lookup(PDFName.of("BaseFont")) : undefined;

    if (baseFont instanceof PDFName) return baseFont.decodeText();
  }

  return "";
}

/** A missing glyph is drawn in the standard face nearest its run's own, under a name per face. */
function fallbackNameFor(page: PageState, fontName: string): string {
  const face = fallbackFace(baseFontOf(page, fontName));

  return face === StandardFonts.Helvetica ? FALLBACK_FONT_NAME : `${FALLBACK_FONT_NAME}-${face}`;
}

function faceOfFallbackName(name: string): string {
  return name === FALLBACK_FONT_NAME ? StandardFonts.Helvetica : name.slice(FALLBACK_FONT_NAME.length + 1);
}

/** What changes in the file's own runs: a run no entry names, or one moved to the overlay, is cleared. */
function textEditList(page: PageState, textList: TextEntry[]): TextEdit[] {
  const kept = new Map<number, TextEntry>();

  for (const entry of textList) {
    if (entry.source !== null && !isMoved(entry)) kept.set(entry.source.ordinal, entry);
  }

  const editList: TextEdit[] = [];

  for (const run of page.sourceRunList) {
    const after = kept.get(run.ordinal)?.text ?? "";

    if (after === run.text) continue;

    editList.push({ runId: `r${page.pageIndex}:${run.ordinal}` as TextRunId, before: run.text, after });
  }

  return editList;
}

/** The catalogue files the overlay needs for this text list; the standard face needs none. */
function overlayFileList(textList: TextEntry[]): FontFile[] {
  const fileList: FontFile[] = [];

  for (const entry of textList) {
    if (!isOverlay(entry) || entry.text.length === 0 || winAnsiCovers(entry.text)) continue;

    for (const line of overlayLayout(entry.text, entry.fontSize, (text, _font, size) => estimateWidth(text, size)).lines) {
      for (const run of line.runs) {
        const file = overlayFileOf(run.text, run.font);

        if (file !== undefined) fileList.push(file);
      }
    }
  }

  return fileList;
}

/**
 * Added and moved text, laid out by `layoutText`: cut by script, each piece in the standard face when WinAnsi
 * holds it and in a catalogue face otherwise, right-to-left stretches in the order they are drawn. Returns
 * the operators and the catalogue faces they show text in, for the page's resources.
 */
function overlayOperators(state: WriterState, page: PageState, textList: TextEntry[]) {
  const partList: Uint8Array[] = [];
  const faceList: { resourceName: string; ref: PDFRef }[] = [];
  const measure = overlayMeasure(state);

  for (const entry of textList) {
    if (!isOverlay(entry) || entry.text.length === 0) continue;

    const left = entry.position.x + page.view.x;
    const top = page.view.y + page.view.height - entry.position.y;
    const firstBaseline = top - entry.fontSize;
    const lineHeight = entry.fontSize * LINE_HEIGHT_FACTOR;
    const isTurned = normalDegrees(entry.rotation) !== 0;

    // Text set sideways turns about its top-left corner as read, the point it was placed at.
    if (isTurned) partList.push(latin1Bytes(`q ${turnMatrixAbout(entry.rotation, left, top).map(fmt).join(" ")} cm\n`));

    partList.push(latin1Bytes("BT 0 g\n"));

    for (const [lineIndex, line] of overlayLayout(entry.text, entry.fontSize, measure).lines.entries()) {
      const baseline = firstBaseline - lineIndex * lineHeight;

      for (const run of line.runs) {
        const at = `${fmt(entry.fontSize)} Tf 1 0 0 1 ${fmt(left + run.x)} ${fmt(baseline)} Tm `;
        const file = overlayFileOf(run.text, run.font);

        if (file === undefined) {
          const encoded = encodeWinAnsi(run.text);

          if (encoded === null) {
            throw new EngineError("internal", { message: "overlay: the standard face cannot show a run layoutText gave it" });
          }

          partList.push(latin1Bytes(`/${OVERLAY_FONT_NAME} ${at}`), encodeLiteralString(encoded), latin1Bytes(" Tj\n"));
          continue;
        }

        const face = state.fontBook.faceOf(file);

        if (face === undefined || !face.covers(run.text)) {
          throw new EngineError("no-glyph", {
            message: `added text has letters no catalogue face has (${file.file})`,
            facts: { font: file.file, scripts: scriptsIn(run.text).join(",") },
          });
        }

        faceList.push(face);
        partList.push(latin1Bytes(`/${face.resourceName} ${at}${showInFace(face, run.text, run.script, 0)}\n`));
      }
    }

    partList.push(latin1Bytes(isTurned ? "ET\nQ\n" : "ET\n"));
  }

  return { bytes: concatBytes(...partList), faceList };
}

function traitsOf(baseFont: string) {
  const name = baseFont.replace(/^[A-Z]{6}\+/, "");

  return { name, bold: /bold|black|heavy|semibold|demi/i.test(name), italic: /italic|oblique|slant/i.test(name) };
}

/** The catalogue file for text in `script` that a run in `fontName` cannot show: built like the run's own face. */
function substituteFileOf(page: PageState, text: string, script: Script, fontName: string): FontFile | undefined {
  const { family, weight } = substituteFace(text, script, traitsOf(baseFontOf(page, fontName)));

  return fontFile(family, weight);
}

/**
 * Rebuilds a page from its original streams: every edit to the file's own text goes through the rewriter
 * in one call, added and moved text goes into an overlay after it. Starting from the original each time
 * means no byte offsets to keep in step, and undo is just a shorter edit list.
 *
 * Throws, leaving the page as it was, when the rewriter refuses an edit. `changedText` is the text of the entry this
 * rebuild is for: the failure names its scripts, never the text.
 */
async function rebuildPage(state: WriterState, page: PageState, textList: TextEntry[], changedText: string): Promise<void> {
  const editList = textEditList(page, textList);
  const rewrite = (substitute: RewriteInput["substitute"], onFallback?: RewriteInput["onFallback"]) =>
    rewriteContent({
      streams: page.base.streams,
      edits: editList,
      redactions: [],
      fallbackFontName: FALLBACK_FONT_NAME,
      fallbackFor: (fontName) => fallbackNameFor(page, fontName),
      encodeFallback: encodeWinAnsi,
      substitute,
      ...(onFallback === undefined ? {} : { onFallback }),
    });
  // The runs' fonts whose letters went to a standard face in the pass that is written, for `onDegraded`.
  const fellBackFontNameSet = new Set<string>();

  // The rewriter asks for a substitute face synchronously, so a first pass only notes which faces it wants;
  // they are loaded and embedded, and the second pass sets the text in them. WinAnsi text never needs one.
  const neededFileList = overlayFileList(textList);

  if (editList.some((edit) => !winAnsiCovers(edit.after))) {
    rewrite((text, script, fontName) => {
      const file = substituteFileOf(page, text, script, fontName);

      if (file !== undefined) neededFileList.push(file);

      return file === undefined ? null : { font: FALLBACK_FONT_NAME, operators: "" };
    });
  }

  await state.fontBook.prepare(neededFileList, scriptsIn(changedText));

  const substituteFaceList: { resourceName: string; ref: PDFRef }[] = [];
  const outcome =
    editList.length === 0
      ? null
      : rewrite((text, script, fontName, at) => {
          const file = substituteFileOf(page, text, script, fontName);
          const face = file === undefined ? undefined : state.fontBook.faceOf(file);

          if (face === undefined || !face.covers(text)) return null;

          substituteFaceList.push(face);

          return { font: face.resourceName, operators: showInFace(face, text, script, at.spaceEm) };
        }, (fontName) => fellBackFontNameSet.add(fontName));

  if (outcome !== null && !outcome.ok) {
    const detail = outcome.failure.detail === undefined ? "" : ` (${outcome.failure.detail})`;

    throw new EngineError(outcome.failure.code, {
      message: `text edit failed: ${outcome.failure.reason}${detail}`,
      facts: {
        ...(outcome.failure.fontName === undefined ? {} : { font: outcome.failure.fontName }),
        scripts: scriptsIn(changedText).join(","),
      },
    });
  }

  const { bytes: overlay, faceList: overlayFaceList } = overlayOperators(state, page, textList);
  const changedStreams = outcome?.streams ?? new Map<string, Uint8Array>();
  const fallbackNameList = outcome?.fallbackFontsUsed ?? [];
  const addedFontRefByName = new Map<string, PDFRef>();

  // Embedding allocates objects; do it before marking what this rebuild owns, so faces survive the next one.
  for (const name of fallbackNameList) addedFontRefByName.set(name, await ensureFace(state, faceOfFallbackName(name)));
  if (overlay.length > 0) addedFontRefByName.set(OVERLAY_FONT_NAME, await ensureFace(state, OVERLAY_FACE));
  for (const face of [...substituteFaceList, ...overlayFaceList]) addedFontRefByName.set(face.resourceName, face.ref);

  // Past the last step that can refuse: what is told here is in the page.
  for (const fontName of fellBackFontNameSet) {
    const baseFont = baseFontOf(page, fontName);

    state.onDegraded?.({
      code: "font-fallback",
      facts: {
        engine: "pdflib",
        font: traitsOf(baseFont).name,
        fallback: fallbackFace(baseFont),
        scripts: scriptsIn(changedText).join(","),
        pageIndex: page.pageIndex,
      },
    });
  }

  const context = state.pdfLibDoc.context;
  const node = page.pdfLibPage.node;

  for (const ref of page.ownedRefList) context.delete(ref);
  page.ownedRefList = [];

  const restoreEntry = (key: string, entry: PDFObject | undefined) => {
    if (entry === undefined) node.delete(PDFName.of(key));
    else node.set(PDFName.of(key), entry);
  };

  restoreEntry("Resources", page.base.resourcesEntry);
  restoreEntry("Contents", page.base.contentsEntry);

  if (changedStreams.size === 0 && overlay.length === 0) return;

  const markObjectNumber = context.largestObjectNumber;

  if (addedFontRefByName.size > 0) {
    // This page's own copy of its resources and font dictionary: both may be shared with other pages.
    const inherited = node.Resources();
    const resources = inherited === undefined ? (context.obj({}) as PDFDict) : inherited.clone(context);
    const currentFonts = resources.lookup(PDFName.of("Font"));
    const fonts = currentFonts instanceof PDFDict ? currentFonts.clone(context) : (context.obj({}) as PDFDict);

    for (const [name, ref] of addedFontRefByName) fonts.set(PDFName.of(name), ref);
    resources.set(PDFName.of("Font"), fonts);
    node.set(PDFName.of("Resources"), resources);
  }

  writeForms(state.pdfLibDoc, page.pdfLibPage, page.base.forms, changedStreams, addedFontRefByName);

  const pageContent = changedStreams.get("page") ?? page.base.streams[0]?.content ?? new Uint8Array(0);

  // q/Q keeps whatever state the file leaves behind (a flipped CTM, a fill colour) away from the overlay.
  writePageContent(page.pdfLibPage, concatBytes(latin1Bytes("q\n"), pageContent, latin1Bytes("\nQ\n"), overlay));

  page.ownedRefList = context
    .enumerateIndirectObjects()
    .map(([ref]) => ref)
    .filter((ref) => ref.objectNumber > markObjectNumber);
}

function buildPageState(pdfLibPage: PdfLibPage, pageIndex: number, sourcePage: PdfSourcePage | undefined): PageState {
  const { streams, forms } = collectStreams(pdfLibPage);
  const crop = pdfLibPage.getCropBox();

  return {
    pageId: `page-${pageIndex + 1}`,
    pageIndex,
    view: { x: crop.x, y: crop.y, width: crop.width, height: crop.height },
    pdfLibPage,
    base: {
      streams,
      forms,
      resourcesEntry: pdfLibPage.node.get(PDFName.of("Resources")),
      contentsEntry: pdfLibPage.node.get(PDFName.of("Contents")),
    },
    sourceRunList: (sourcePage?.textRunList ?? []).map((run, ordinal) => ({
      text: run.str,
      ordinal,
      position: run.position,
      width: run.width,
      height: run.height,
      rotation: run.rotation ?? 0,
    })),
    ownedRefList: [],
  };
}

function pageOf(state: WriterState, pageId: PageId): PageState {
  const page = state.pageByIndex[pageIndexForId(pageId)];

  if (page === undefined) throw new EngineError("page-not-found", { message: `writer has no page ${pageId}` });

  return page;
}

function toEntry(page: PageState, { sourceIndex, text, fontSize, position, rotation = 0 }: PageText): TextEntry {
  if (sourceIndex === null) return { source: null, text, fontSize, position, rotation };

  const source = page.sourceRunList[sourceIndex];

  if (source === undefined) {
    throw new EngineError("object-not-found", { message: `page ${page.pageId} has no text run ${sourceIndex}` });
  }

  return { source, text, fontSize, position, rotation };
}

/** Text that differs from what the file shows: what a refusal names the scripts of. */
function changedTextOf(entryList: TextEntry[]): string {
  return entryList
    .filter((entry) => entry.source === null || isMoved(entry) || entry.text !== entry.source.text)
    .map((entry) => entry.text)
    .join(" ");
}

/** Rebuilds the page from the original to show exactly `textList`; `rebuildPage` throws before it changes the page. */
async function renderPageText(state: WriterState, pageId: PageId, textList: readonly PageText[]): Promise<void> {
  const page = pageOf(state, pageId);
  const entryList = textList.map((text) => toEntry(page, text));

  await rebuildPage(state, page, entryList, changedTextOf(entryList));
  await refreshCurrentBytes(state);
}

/** drawSvgPath flips y around its origin: put the origin at the page's top-left corner, as in view space. */
function topLeftOf(view: ViewBox) {
  return { x: view.x, y: view.y + view.height };
}

function toPdfLibColor(color: Rgb) {
  return rgb(color.r, color.g, color.b);
}

/**
 * Paints one command, turned when it says so: the rotation goes in a graphics state around it. Clockwise as seen is
 * a negative angle in the PDF's user space, where y grows up.
 */
function paintCommand(exportPage: PdfLibPage, view: ViewBox, command: PaintCommand): void {
  const { rotation } = command;

  if (rotation === undefined || rotation.angle % 360 === 0) {
    paintUnturned(exportPage, view, command);

    return;
  }

  const centerX = view.x + rotation.center.x;
  const centerY = view.y + view.height - rotation.center.y;

  exportPage.pushOperators(pushGraphicsState(), concatTransformationMatrix(...turnMatrixAbout(rotation.angle, centerX, centerY)));
  paintUnturned(exportPage, view, command);
  exportPage.pushOperators(popGraphicsState());
}

/** Paints one command on the export copy of its page. Commands are in view space; the page's box maps them. */
function paintUnturned(exportPage: PdfLibPage, view: ViewBox, command: PaintCommand): void {
  if (command.kind === "fill-rect") {
    exportPage.drawRectangle({
      x: view.x + command.x,
      y: view.y + view.height - command.y - command.height,
      width: command.width,
      height: command.height,
      color: toPdfLibColor(command.color),
      opacity: command.opacity,
    });

    return;
  }

  const { stroke } = command;
  const roundJoin = stroke.lineJoin === "round";

  // drawSvgPath has no line-join option; set it in a graphics state around the call.
  if (roundJoin) exportPage.pushOperators(pushGraphicsState(), setLineJoin(LineJoinStyle.Round));

  exportPage.drawSvgPath(command.pathData, {
    ...topLeftOf(view),
    borderColor: toPdfLibColor(stroke.color),
    borderWidth: stroke.width,
    borderLineCap: stroke.lineCap === "round" ? LineCapStyle.Round : LineCapStyle.Butt,
    // Left out when opaque and normal, so a plain stroke adds no graphics state to the file.
    borderOpacity: stroke.opacity < 1 || command.blendMode !== "normal" ? stroke.opacity : undefined,
    blendMode: command.blendMode === "multiply" ? BlendMode.Multiply : undefined,
    color: command.fill === null ? undefined : toPdfLibColor(command.fill),
  });

  if (roundJoin) exportPage.pushOperators(popGraphicsState());
}

/** The edge of an added field: thin and grey, so a printed form shows where to write without a heavy frame. */
const FORM_FIELD_BORDER = { color: rgb(0.62, 0.63, 0.67), width: 0.75 };

/**
 * A name the form does not have yet: the file may come with fields of its own, and a second field of one name would
 * be the same field, filled in together. The core already made the added names unique among themselves.
 */
function freeFieldName(name: string, takenSet: Set<string>): string {
  let free = name;

  for (let suffix = 2; takenSet.has(free); suffix += 1) free = `${name} ${suffix}`;

  takenSet.add(free);

  return free;
}

/** The size operator of a default appearance string (`/Helv 12 Tf`): font name, then size. */
const FONT_SIZE_OPERATOR = /(\/[^\0\t\n\f\r ]+[\0\t\n\f\r ]+)(\d*\.\d+|\d+)([\0\t\n\f\r ]+Tf)/;

/**
 * Makes a field's size Auto: 0 in its default appearance, which tells the viewer to fit the text to the box.
 * pdf-lib refuses 0 in `setFontSize` and writes the size it laid the empty field out with, so this goes after the
 * appearances are drawn, on the field and each of its widgets.
 */
function leaveFontSizeToViewer(pdfField: PDFTextField | PDFDropdown): void {
  for (const holder of [pdfField.acroField, ...pdfField.acroField.getWidgets()]) {
    const appearance = holder.getDefaultAppearance();

    if (appearance !== undefined) holder.setDefaultAppearance(appearance.replace(FONT_SIZE_OPERATOR, "$10$3"));
  }
}

/**
 * The box a field takes on the page, in the page's user space, and its turn as the PDF counts it: anticlockwise,
 * in quarters (`/MK /R`). A field turned a quarter about its centre takes its box with the sides swapped.
 */
function fieldFootprint(view: ViewBox, field: FormField) {
  const clockwise = ((Math.round((field.rotation ?? 0) / 90) * 90) % 360 + 360) % 360;
  const isSideways = clockwise === 90 || clockwise === 270;
  const width = isSideways ? field.height : field.width;
  const height = isSideways ? field.width : field.height;
  const left = field.x + (field.width - width) / 2;
  const top = field.y + (field.height - height) / 2;

  return { x: view.x + left, y: view.y + view.height - top - height, width, height, turn: (360 - clockwise) % 360 };
}

/** Where a field's widget goes, in the page's user space, with the field's thin grey frame and no fill. */
function widgetOptions(view: ViewBox, field: FormField) {
  // pdf-lib centres the frame's line on the rectangle's edge: half a line in, so the widget fills the box exactly.
  const halfLine = FORM_FIELD_BORDER.width / 2;
  const footprint = fieldFootprint(view, field);
  // A turned widget is laid from the corner pdf-lib turns it about: the one that puts it on the footprint.
  const cornerByTurn: Record<number, { x: number; y: number }> = {
    0: { x: footprint.x + halfLine, y: footprint.y + halfLine },
    90: { x: footprint.x + field.height - halfLine, y: footprint.y + halfLine },
    180: { x: footprint.x + field.width - halfLine, y: footprint.y + field.height - halfLine },
    270: { x: footprint.x + halfLine, y: footprint.y + field.width - halfLine },
  };
  const corner = cornerByTurn[footprint.turn] ?? { x: footprint.x + halfLine, y: footprint.y + halfLine };

  return {
    ...corner,
    width: field.width - 2 * halfLine,
    height: field.height - 2 * halfLine,
    rotate: degrees(footprint.turn),
    borderColor: FORM_FIELD_BORDER.color,
    borderWidth: FORM_FIELD_BORDER.width,
    // No fill: the page under the field stays visible, as it is in the editor.
    backgroundColor: undefined,
  };
}

/** What every kind of field carries: Required, and the hint as TU, the description viewers show as its tooltip. */
function setCommonFlags(pdfField: PDFField, field: FormField): void {
  if (field.required) pdfField.enableRequired();
  // Hex, so any script survives.
  if (field.hint.trim() !== "") pdfField.acroField.dict.set(PDFName.of("TU"), PDFHexString.fromText(field.hint.trim()));
}

/** A date format as the viewers' form scripts write it (`AFDate_FormatEx`). */
const ACROBAT_DATE_FORMAT: Readonly<Record<DateFormat, string>> = {
  "Month D, YYYY": "mmmm d, yyyy",
  "Mon D, YYYY": "mmm d, yyyy",
  "MM/DD/YYYY": "mm/dd/yyyy",
  "DD.MM.YYYY": "dd.mm.yyyy",
  "YYYY-MM-DD": "yyyy-mm-dd",
};

/**
 * Makes a text field a date field, as Acrobat does: a keystroke script that takes only a date, and a format script
 * that writes it in `format`. Viewers without scripts keep it a plain text field.
 */
function makeDateField(textField: PDFTextField, format: DateFormat): void {
  const context = textField.acroField.dict.context;
  const pattern = ACROBAT_DATE_FORMAT[format];
  const script = (code: string) => context.obj({ S: PDFName.of("JavaScript"), JS: PDFString.of(code) });

  textField.acroField.dict.set(
    PDFName.of("AA"),
    context.obj({ K: script(`AFDate_KeystrokeEx("${pattern}");`), F: script(`AFDate_FormatEx("${pattern}");`) }),
  );
}

/**
 * Adds a signature field, which pdf-lib can read but not make: one dictionary that is both the field and its widget,
 * with the thin grey frame drawn as its appearance, since a viewer draws nothing for an empty signature field.
 */
function addSignatureField(exportDoc: PDFDocument, exportPage: PdfLibPage, name: string, view: ViewBox, field: FormField): PDFField {
  const context = exportDoc.context;
  const { color: borderColor, width: borderWidth } = FORM_FIELD_BORDER;
  // The widget takes the field's box as it lies on the page; a frame looks the same however the field is turned.
  const { x, y, width, height, turn } = fieldFootprint(view, field);
  const appearance = context.formXObject(
    [
      setStrokingRgbColor(borderColor.red, borderColor.green, borderColor.blue),
      setLineWidth(borderWidth),
      rectangle(borderWidth / 2, borderWidth / 2, width - borderWidth, height - borderWidth),
      stroke(),
    ],
    { BBox: [0, 0, width, height] },
  );
  const fieldRef = context.register(
    context.obj({
      FT: "Sig",
      T: PDFHexString.fromText(name),
      Type: "Annot",
      Subtype: "Widget",
      Rect: [x, y, x + width, y + height],
      // Printed.
      F: 4,
      P: exportPage.ref,
      AP: { N: context.register(appearance) },
      // Turned with the field, so a viewer's signing box stands as the field does.
      ...(turn === 0 ? {} : { MK: { R: turn } }),
    }),
  );

  exportPage.node.addAnnot(fieldRef);
  exportDoc.getForm().acroForm.addField(fieldRef);

  return exportDoc.getForm().getSignature(name);
}

/** What the fields of one export share: the names taken in the form, and the radio groups made so far by name. */
interface FormFieldContext {
  takenNameSet: Set<string>;
  radioGroupByName: Map<string, PDFRadioGroup>;
}

/**
 * Adds one field to the export copy's form, with its widget on the page. The field's box is in view space. A radio
 * button joins its group, made by the first of its buttons. Gives back a text field or a dropdown whose size is Auto,
 * to be fixed up once the appearances are drawn.
 */
function addFormField(
  exportDoc: PDFDocument,
  exportPage: PdfLibPage,
  view: ViewBox,
  field: FormField,
  context: FormFieldContext,
): PDFTextField | PDFDropdown | null {
  const form = exportDoc.getForm();

  if (field.kind === "radio") {
    let radioGroup = context.radioGroupByName.get(field.name);

    if (radioGroup === undefined) {
      radioGroup = form.createRadioGroup(freeFieldName(field.name, context.takenNameSet));
      setCommonFlags(radioGroup, field);
      context.radioGroupByName.set(field.name, radioGroup);
    }

    radioGroup.addOptionToPage(field.option, exportPage, widgetOptions(view, field));
    if (field.checked) radioGroup.select(field.option);

    return null;
  }

  const name = freeFieldName(field.name, context.takenNameSet);

  if (field.kind === "checkbox") {
    const checkBox = form.createCheckBox(name);

    setCommonFlags(checkBox, field);
    checkBox.addToPage(exportPage, widgetOptions(view, field));
    if (field.checked) checkBox.check();

    return null;
  }

  if (field.kind === "signature") {
    setCommonFlags(addSignatureField(exportDoc, exportPage, name, view, field), field);

    return null;
  }

  if (field.kind === "dropdown") {
    const dropdown = form.createDropdown(name);

    setCommonFlags(dropdown, field);
    dropdown.setOptions([...field.optionList]);
    dropdown.addToPage(exportPage, widgetOptions(view, field));
    if (field.value !== "") dropdown.select(field.value);

    if (field.fontSize === null) return dropdown;

    dropdown.setFontSize(field.fontSize);

    return null;
  }

  const textField = form.createTextField(name);

  setCommonFlags(textField, field);
  if (field.kind === "text" && field.multiline) textField.enableMultiline();
  if (field.kind === "date") makeDateField(textField, field.dateFormat);
  textField.addToPage(exportPage, widgetOptions(view, field));
  if (field.value !== "") textField.setText(field.value);

  if (field.fontSize === null) return textField;

  textField.setFontSize(field.fontSize);

  return null;
}

/**
 * Builds the export from a throwaway copy of the current bytes, with the paint and the form fields the core asked
 * for on top, then puts the copy's pages in the order and turn of `pageList`. The live document and page content stay
 * untouched, so export can repeat and undo/redo keep working after it.
 */
async function bakeExportBytes(
  state: WriterState,
  paint: PaintByPageId,
  formFields: FormFieldsByPageId,
  pageList: readonly ExportPage[] | undefined,
): Promise<Uint8Array> {
  const exportDoc = await PDFDocument.load(state.currentBytes);
  const exportPageList = exportDoc.getPages();
  const hasFormFields = Object.values(formFields).some((fieldList) => fieldList.length > 0);
  // Read only when there are fields to add: getForm() gives a file without a form an empty one.
  const context: FormFieldContext = {
    takenNameSet: new Set(hasFormFields ? exportDoc.getForm().getFields().map((field) => field.getName()) : []),
    radioGroupByName: new Map(),
  };
  const autoSizeFieldList: (PDFTextField | PDFDropdown)[] = [];
  const exportPageById = new Map<PageId, PdfLibPage>();

  for (const [pageIndex, page] of state.pageByIndex.entries()) {
    const exportPage = exportPageList[pageIndex];

    if (exportPage === undefined) {
      throw new EngineError("internal", { message: `export copy has no page ${page.pageId}` });
    }

    exportPageById.set(page.pageId, exportPage);

    for (const command of paint[page.pageId] ?? []) {
      paintCommand(exportPage, page.view, command);
    }
    for (const field of formFields[page.pageId] ?? []) {
      const autoSizeField = addFormField(exportDoc, exportPage, page.view, field, context);

      if (autoSizeField !== null) autoSizeFieldList.push(autoSizeField);
    }
  }

  if (hasFormFields) {
    // Drawn here rather than by save(), which would write the drawn size back over Auto.
    exportDoc.getForm().updateFieldAppearances();
    autoSizeFieldList.forEach(leaveFontSizeToViewer);
  }

  // Last: the fields above find their pages by the file's order.
  if (pageList !== undefined) arrangeExportPages(exportDoc, exportPageById, pageList);

  return copyBytes(await (hasFormFields ? exportDoc.save({ updateFieldAppearances: false }) : exportDoc.save()));
}

function createWriter(state: WriterState): DocumentWriter {
  return {
    getBytes: () => state.currentBytes,
    renderPageText: (pageId, textList) => renderPageText(state, pageId, textList),
    measureText: (pageId, text) => textBounds(toEntry(pageOf(state, pageId), text), overlayWidthOf(state)),
    save: async (paint, formFields, pageList, password) => {
      const bytes = await bakeExportBytes(state, paint, formFields, pageList);

      return password === undefined || password === null ? bytes : copyBytes(await encryptWithPassword(bytes, password));
    },
    close: () => undefined,
  };
}

export async function openPdflibWriter({ bytes, source, loadFont, onDegraded }: OpenPdflibWriterOptions): Promise<DocumentWriter> {
  const pdfLibDoc = await loadPdfWithFault(bytes);
  const pageByIndex = pdfLibDoc
    .getPages()
    .map((page, index) => buildPageState(page, index, source?.pageList[index]));

  return createWriter({
    pdfLibDoc,
    fontBook: createFontBook(pdfLibDoc, loadFont),
    currentBytes: copyBytes(bytes),
    pageByIndex,
    faceRefByName: new Map(),
    ...(onDegraded === undefined ? {} : { onDegraded }),
  });
}
