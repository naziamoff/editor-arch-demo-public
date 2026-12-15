import type {
  DocumentWriter,
  PageText,
  PaintByPageId,
  PaintCommand,
  Rgb,
} from "@editor/engine-contract/document-writer";
import type { ObjectBounds, PageId, Point } from "@editor/engine-contract/page";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import { EngineError } from "./engine-error";
import { PLAIN, faceFor, scriptsIn, traitsOf, type Face } from "./faces";
import type { PdfiumModule } from "./init-pdfium";
import { loadPdfium } from "./load-pdfium";
import { pageIndexForId } from "./page-id";
import { PdfiumApi, type OpenDocument, type ViewBox } from "./pdfium-api";
import { parseSvgPath } from "./svg-path";

/**
 * A `DocumentWriter` on PDFium. It edits the page's objects rather than its content stream: a file run is found among
 * the page's text objects by its text and place, changed with `FPDFText_SetText` or replaced, and PDFium writes the
 * page's content anew. As in the pdf-lib writer, every change starts from the original file with the full list of
 * what each page should show, so undo is a shorter list and a refused change leaves nothing behind.
 */

const LINE_HEIGHT_FACTOR = 1.2;
/** fpdf_edit.h */
const FPDF_PAGEOBJ_TEXT = 1;
const FPDF_FILLMODE_NONE = 0;
const FPDF_FILLMODE_WINDING = 2;
const FPDF_FONT_TRUETYPE = 2;
const FPDF_LINECAP_BUTT = 0;
const FPDF_LINECAP_ROUND = 1;
const FPDF_LINEJOIN_MITER = 0;
const FPDF_LINEJOIN_ROUND = 1;
/** How many times one change may stop to load a catalogue face before it gives up. */
const MAX_FONT_LOADS = 8;

/** Gets a catalogue font file (`arimo-regular.ttf`…) for text the standard faces cannot show. */
export type LoadFontFile = (fileName: string) => Promise<Uint8Array>;

export interface OpenPdfiumWriterOptions {
  bytes: Uint8Array;
  /** Text runs as the reader sees them, from either reader. Without it the writer knows no existing text. */
  source?: PdfSource;
  /** Where PDFium comes from: the bundled wasm, shared with the reader, by default; tests pass one read from disk. */
  loadModule?: () => Promise<PdfiumModule>;
  /** Without it, text outside WinAnsi is refused with `font-unavailable`. */
  loadFont?: LoadFontFile;
  /** Told when a changed run's own font lacks a letter and the run is set in a standard or catalogue face instead. */
  onDegraded?: (degradation: EngineDegradation) => void;
}

/** A run the file already has, as the reader reported it. */
interface SourceRun {
  text: string;
  position: Point;
  width: number;
  height: number;
  fontSize: number;
}

interface TextEntry {
  source: SourceRun | null;
  text: string;
  fontSize: number;
  position: Point;
}

/** A build stopped because it needs a catalogue face that is not loaded yet; the writer loads it and starts again. */
class FontNeeded {
  constructor(readonly file: string) {}
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
}

function isMoved(entry: TextEntry): boolean {
  return entry.source !== null && !samePoint(entry.position, entry.source.position);
}

/** Drawn as new objects rather than by the file's own: added text, and file text moved elsewhere. */
function isOverlay(entry: TextEntry): boolean {
  return entry.source === null || isMoved(entry);
}

/** For comparing text as the file has it with text as PDFium reads it back: no spacing, no control characters. */
function comparable(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\s\u0000-\u001f\u007f]+/g, "");
}

/** Text that differs from what the file shows: what a refusal names the scripts of. */
function changedTextOf(entryList: TextEntry[]): string {
  return entryList
    .filter((entry) => entry.source === null || isMoved(entry) || entry.text !== entry.source.text)
    .map((entry) => entry.text)
    .join(" ");
}

function estimateWidth(text: string, fontSize: number): number {
  return [...text].length * fontSize * 0.55;
}

/** A text object on the page as loaded from the file: what it shows and where its first glyph sits, in view space. */
interface PageTextObject {
  handle: number;
  text: string;
  origin: Point;
}

/** An object this build set text in, to read back once every change on the page is made. */
interface TouchedObject {
  handle: number;
  text: string;
  /** Replaces the object with one in a face that can show the text; null when there is nothing nearer to try. */
  replace: (() => number) | null;
}

export async function openPdfiumWriter({
  bytes,
  source,
  loadModule = loadPdfium,
  loadFont,
  onDegraded,
}: OpenPdfiumWriterOptions): Promise<DocumentWriter> {
  const api = new PdfiumApi(await loadModule());
  const { m } = api;
  const originalBytes = bytes.slice();
  // Opened once to check the bytes and count pages; every build opens its own copy.
  const probe = api.openDocument(originalBytes);
  const pageCount = m.FPDF_GetPageCount(probe.handle);

  api.closeDocument(probe);

  const sourceRunsByPage: SourceRun[][] = Array.from({ length: pageCount }, (_, pageIndex) =>
    (source?.pageList[pageIndex]?.textRunList ?? []).map((run) => ({
      text: run.str,
      position: run.position,
      width: run.width,
      height: run.height,
      fontSize: run.fontSize,
    })),
  );
  const fontBytesByFile = new Map<string, Uint8Array>();
  /** What each changed page shows: the whole description, as the core last gave it. */
  let textByPage = new Map<number, TextEntry[]>();
  let currentBytes: Uint8Array = originalBytes;

  // ── Measuring: a page of its own in a document of its own, never saved ──────────────────────────────────────────
  const measureDoc = api.newDocument();
  const measurePage = m.FPDFPage_New(measureDoc.handle, 0, 10_000, 1_000);
  const measureFontByFace = new Map<string, number>();
  const widthCache = new Map<string, number>();

  function faceKey(face: Face): string {
    return face.kind === "standard" ? face.name : face.file;
  }

  /** Loads the face into the document, or asks for its file when it is not loaded yet. */
  function loadFace(document: OpenDocument, face: Face, cache: Map<string, number>): number {
    const key = faceKey(face);
    const cached = cache.get(key);

    if (cached !== undefined) return cached;

    let font: number;

    if (face.kind === "standard") {
      font = m.FPDFText_LoadStandardFont(document.handle, face.name);
    } else {
      const fontBytes = fontBytesByFile.get(face.file);

      if (fontBytes === undefined) throw new FontNeeded(face.file);

      // PDFium copies the data into the font object; it embeds the whole face, with a ToUnicode map.
      font = api.withBytes(fontBytes, (pointer) =>
        m.FPDFText_LoadFont(document.handle, pointer, fontBytes.length, FPDF_FONT_TRUETYPE, true),
      );
    }

    if (font === 0) throw new EngineError("font-unavailable", { message: `PDFium could not load the face ${key}`, facts: { font: key } });

    cache.set(key, font);

    return font;
  }

  /** One line's advance as PDFium lays it out: from the first glyph's origin to the last glyph's advance. */
  function lineWidth(text: string, fontSize: number): number {
    if (text.length === 0) return 0;

    const face = faceFor(text, PLAIN);
    const key = `${faceKey(face)}|${fontSize}|${text}`;
    const cached = widthCache.get(key);

    if (cached !== undefined) return cached;
    if (face.kind === "catalogue" && !fontBytesByFile.has(face.file)) return estimateWidth(text, fontSize);

    const font = loadFace(measureDoc, face, measureFontByFace);
    const textObject = m.FPDFPageObj_CreateTextObj(measureDoc.handle, font, fontSize);

    api.setText(textObject, text);
    m.FPDFPageObj_Transform(textObject, 1, 0, 0, 1, 0, 100);
    m.FPDFPage_InsertObject(measurePage, textObject);

    const textPage = m.FPDFText_LoadPage(measurePage);
    let width = 0;

    try {
      const charCount = m.FPDFText_CountChars(textPage);

      for (let index = charCount - 1; index >= 0; index -= 1) {
        if (m.FPDFText_IsGenerated(textPage, index) === 1) continue;

        // FS_RECTF: left, top, right, bottom.
        m.FPDFText_GetLooseCharBox(textPage, index, api.scratch);
        width = api.read(8, "float");
        break;
      }
    } finally {
      m.FPDFText_ClosePage(textPage);
      m.FPDFPage_RemoveObject(measurePage, textObject);
      m.FPDFPageObj_Destroy(textObject);
    }

    widthCache.set(key, width);

    return width;
  }

  function overlayWidth(text: string, fontSize: number): number {
    return Math.max(0, ...text.split("\n").map((line) => lineWidth(line, fontSize)));
  }

  function textBounds(entry: TextEntry): ObjectBounds {
    const { source: run } = entry;

    if (run === null || isMoved(entry)) {
      return {
        width: Math.max(1, overlayWidth(entry.text, entry.fontSize)),
        height: Math.max(1, Math.round(entry.fontSize * LINE_HEIGHT_FACTOR)),
      };
    }

    if (entry.text === run.text) return { width: run.width, height: run.height };

    // The file's face is not measured here; scale the reader's width by how the text's length changed.
    const ratio = overlayWidth(entry.text, 1000) / Math.max(1, overlayWidth(run.text, 1000));

    return { width: Math.max(1, run.width * ratio), height: run.height };
  }

  // ── Building a page from the original ────────────────────────────────────────────────────────────────────────────

  function toEntry(pageIndex: number, { sourceIndex, text, fontSize, position }: PageText): TextEntry {
    if (sourceIndex === null) return { source: null, text, fontSize, position };

    const run = sourceRunsByPage[pageIndex]?.[sourceIndex];

    if (run === undefined) {
      throw new EngineError("object-not-found", { message: `page ${pageIndex + 1} has no text run ${sourceIndex}` });
    }

    return { source: run, text, fontSize, position };
  }

  function readTextObjects(page: number, view: ViewBox): PageTextObject[] {
    const textPage = m.FPDFText_LoadPage(page);
    const objectList: PageTextObject[] = [];

    try {
      const objectCount = m.FPDFPage_CountObjects(page);

      for (let index = 0; index < objectCount; index += 1) {
        const handle = m.FPDFPage_GetObject(page, index);

        if (m.FPDFPageObj_GetType(handle) !== FPDF_PAGEOBJ_TEXT) continue;

        // FS_MATRIX: a b c d e f, as floats; e and f are where the text starts.
        m.FPDFPageObj_GetMatrix(handle, api.scratch);

        const x = api.read(16, "float");
        const y = api.read(20, "float");

        objectList.push({
          handle,
          text: api.objectText(handle, textPage),
          origin: { x: x - view.left, y: view.top - y },
        });
      }
    } finally {
      m.FPDFText_ClosePage(textPage);
    }

    return objectList;
  }

  /**
   * The text objects that show a run: consecutive objects whose text together is the run's, the nearest such stretch
   * to where the reader saw the run. A reader may join several objects into one run, or report one object as one run.
   */
  function locateRun(run: SourceRun, objectList: PageTextObject[], claimed: Set<number>): PageTextObject[] | null {
    const wanted = comparable(run.text);
    const baseline = { x: run.position.x, y: run.position.y + run.fontSize };
    let best: { list: PageTextObject[]; distance: number } | null = null;

    for (let start = 0; start < objectList.length; start += 1) {
      let joined = "";

      for (let end = start; end < objectList.length && end - start < 32; end += 1) {
        const object = objectList[end]!;

        if (claimed.has(object.handle)) break;

        joined += comparable(object.text);

        if (!wanted.startsWith(joined)) break;
        if (joined !== wanted) continue;

        const first = objectList[start]!;
        const distance = Math.hypot(first.origin.x - baseline.x, first.origin.y - baseline.y);

        if (best === null || distance < best.distance) best = { list: objectList.slice(start, end + 1), distance };
        break;
      }
    }

    return best?.list ?? null;
  }

  function removeObject(page: number, handle: number): void {
    m.FPDFPage_RemoveObject(page, handle);
    m.FPDFPageObj_Destroy(handle);
  }

  function setFill(handle: number, color: Rgb, opacity = 1): void {
    m.FPDFPageObj_SetFillColor(
      handle,
      Math.round(color.r * 255),
      Math.round(color.g * 255),
      Math.round(color.b * 255),
      Math.round(opacity * 255),
    );
  }

  /**
   * Builds the document from the original bytes with every page showing what `pages` says. Throws `FontNeeded`.
   * Each run set in another face than its own goes into `fallbackList`.
   */
  function buildDocument(pages: Map<number, TextEntry[]>, fallbackList: EngineDegradation[]): Uint8Array {
    const document = api.openDocument(originalBytes);
    const fontByFace = new Map<string, number>();

    try {
      for (const [pageIndex, entryList] of pages) {
        api.withPage(document, pageIndex, (page) =>
          buildPage(document, page, pageIndex, entryList, fontByFace, fallbackList),
        );
      }

      return api.saveDocument(document);
    } finally {
      for (const font of fontByFace.values()) m.FPDFFont_Close(font);
      api.closeDocument(document);
    }
  }

  function buildPage(
    document: OpenDocument,
    page: number,
    pageIndex: number,
    entryList: TextEntry[],
    fontByFace: Map<string, number>,
    fallbackList: EngineDegradation[],
  ): void {
    const view = api.viewBox(page);
    const sourceRunList = sourceRunsByPage[pageIndex] ?? [];
    const objectList = readTextObjects(page, view);
    const claimed = new Set<number>();
    const touchedList: TouchedObject[] = [];
    const keptByRun = new Map<SourceRun, TextEntry>();
    const changedText = changedTextOf(entryList);

    for (const entry of entryList) {
      if (entry.source !== null && !isMoved(entry)) keptByRun.set(entry.source, entry);
    }

    /**
     * A text object in `face` on the page, at the user-space origin until the caller places it. Drawn last, or at
     * `atIndex` in the page's drawing order.
     */
    const newTextObject = (face: Face, text: string, fontSize: number, atIndex?: number): number => {
      const font = loadFace(document, face, fontByFace);
      const handle = m.FPDFPageObj_CreateTextObj(document.handle, font, fontSize);

      api.setText(handle, text);
      if (atIndex === undefined) m.FPDFPage_InsertObject(page, handle);
      else m.FPDFPage_InsertObjectAtIndex(page, handle, atIndex);

      return handle;
    };

    const indexOfObject = (handle: number): number => {
      const objectCount = m.FPDFPage_CountObjects(page);

      for (let index = 0; index < objectCount; index += 1) {
        if (m.FPDFPage_GetObject(page, index) === handle) return index;
      }

      return objectCount;
    };

    // The file's own runs: a run no entry names, or one moved, is removed; a changed one gets its new text.
    for (const run of sourceRunList) {
      const kept = keptByRun.get(run);

      if (kept !== undefined && kept.text === run.text) continue;

      const located = locateRun(run, objectList, claimed);

      if (located === null) {
        throw new EngineError("text-not-found", {
          message: "text edit failed: the run is not among the page's text objects",
          facts: { scripts: scriptsIn(changedText).join(",") },
        });
      }

      for (const object of located) claimed.add(object.handle);

      const [first, ...rest] = located;

      for (const object of rest) removeObject(page, object.handle);

      if (kept === undefined || kept.text.length === 0) {
        removeObject(page, first!.handle);
        continue;
      }

      const handle = first!.handle;
      const text = kept.text;

      api.setText(handle, text);
      touchedList.push({
        handle,
        text,
        // The file's face lacks a letter: set the run in the standard or catalogue face nearest it, in its place.
        replace: () => {
          const font = m.FPDFTextObj_GetFont(handle);
          const baseFontName = api.baseFontName(font);
          const face = faceFor(text, traitsOf(baseFontName, m.FPDFFont_GetWeight(font)));

          m.FPDFTextObj_GetFontSize(handle, api.scratch);

          const fontSize = api.read(0, "float");

          m.FPDFPageObj_GetMatrix(handle, api.scratch);

          const matrix = api.heap().slice(api.scratch, api.scratch + 24);

          m.FPDFPageObj_GetFillColor(handle, api.scratch, api.scratch + 4, api.scratch + 8, api.scratch + 12);

          const [r, g, b, a] = [0, 4, 8, 12].map((offset) => api.read(offset, "i32"));
          // In the run's own place in the drawing order, so whatever the file draws over it still covers it.
          const replacement = newTextObject(face, text, fontSize, indexOfObject(handle));

          api.heap().set(matrix, api.scratch);
          m.FPDFPageObj_SetMatrix(replacement, api.scratch);
          m.FPDFPageObj_SetFillColor(replacement, r!, g!, b!, a!);
          removeObject(page, handle);
          fallbackList.push({
            code: "font-fallback",
            facts: {
              engine: "pdfium",
              font: baseFontName.replace(/^[A-Z]{6}\+/, ""),
              fallback: face.kind === "standard" ? face.name : face.file,
              scripts: scriptsIn(text).join(","),
              pageIndex,
            },
          });

          return replacement;
        },
      });
    }

    // Added and moved text: one object per line, black, in Helvetica or the catalogue face drawn to its widths.
    for (const entry of entryList) {
      if (!isOverlay(entry)) continue;

      entry.text.split("\n").forEach((line, lineIndex) => {
        if (line.length === 0) return;

        const left = view.left + entry.position.x;
        const baseline = view.top - entry.position.y - entry.fontSize - lineIndex * entry.fontSize * LINE_HEIGHT_FACTOR;
        const handle = newTextObject(faceFor(line, PLAIN), line, entry.fontSize);

        m.FPDFPageObj_Transform(handle, 1, 0, 0, 1, left, baseline);
        setFill(handle, { r: 0, g: 0, b: 0 });
        touchedList.push({ handle, text: line, replace: null });
      });
    }

    verifyText(page, touchedList, changedText);
    m.FPDFPage_GenerateContent(page);
  }

  /**
   * Reads every changed object back through its font. A face that lacks a letter shows something else: the object is
   * moved to a nearer face once, and refused with `no-glyph` when that face lacks it too.
   */
  function verifyText(page: number, touchedList: TouchedObject[], changedText: string): void {
    let pending = touchedList;

    for (let pass = 0; pending.length > 0; pass += 1) {
      const textPage = m.FPDFText_LoadPage(page);
      const failedList: TouchedObject[] = [];

      try {
        for (const touched of pending) {
          if (comparable(api.objectText(touched.handle, textPage)) !== comparable(touched.text)) failedList.push(touched);
        }
      } finally {
        m.FPDFText_ClosePage(textPage);
      }

      const failed = failedList[0];

      if (failed === undefined) return;

      if (pass > 0 || failedList.some((touched) => touched.replace === null)) {
        throw new EngineError("no-glyph", {
          message: "text edit failed: no face the writer has can show the text",
          facts: { scripts: scriptsIn(changedText).join(",") },
        });
      }

      pending = failedList.map((touched) => ({ handle: touched.replace!(), text: touched.text, replace: null }));
    }
  }

  /** Builds with `pages`, loading catalogue faces the build asks for. */
  async function build(
    pages: Map<number, TextEntry[]>,
    changedText: string,
  ): Promise<{ bytes: Uint8Array; fallbackList: EngineDegradation[] }> {
    for (let attempt = 0; ; attempt += 1) {
      const fallbackList: EngineDegradation[] = [];

      try {
        return { bytes: buildDocument(pages, fallbackList), fallbackList };
      } catch (error) {
        if (!(error instanceof FontNeeded)) throw error;

        if (loadFont === undefined || attempt >= MAX_FONT_LOADS) {
          throw new EngineError("font-unavailable", {
            message: `no font loader for ${error.file}`,
            facts: { font: error.file, scripts: scriptsIn(changedText).join(",") },
          });
        }

        const fontBytes = await loadFont(error.file).catch((cause: unknown) => {
          throw new EngineError("font-unavailable", {
            message: `${error.file} could not be loaded`,
            facts: { font: error.file, scripts: scriptsIn(changedText).join(",") },
            cause,
          });
        });

        fontBytesByFile.set(error.file, fontBytes);
      }
    }
  }

  // ── Export paint ─────────────────────────────────────────────────────────────────────────────────────────────────

  function paintCommand(page: number, view: ViewBox, command: PaintCommand): void {
    const toX = (x: number) => view.left + x;
    const toY = (y: number) => view.top - y;
    let handle: number;

    if (command.kind === "fill-rect") {
      handle = m.FPDFPageObj_CreateNewRect(toX(command.x), toY(command.y + command.height), command.width, command.height);
      setFill(handle, command.color, command.opacity);
      m.FPDFPath_SetDrawMode(handle, FPDF_FILLMODE_WINDING, false);
    } else {
      const segmentList = parseSvgPath(command.pathData);
      const first = segmentList[0];

      if (first === undefined || first.kind !== "move") throw new EngineError("internal", { message: "path paint does not start with a move" });

      handle = m.FPDFPageObj_CreateNewPath(toX(first.x), toY(first.y));

      for (const segment of segmentList.slice(1)) {
        if (segment.kind === "move") m.FPDFPath_MoveTo(handle, toX(segment.x), toY(segment.y));
        else if (segment.kind === "line") m.FPDFPath_LineTo(handle, toX(segment.x), toY(segment.y));
        else if (segment.kind === "cubic") {
          m.FPDFPath_BezierTo(handle, toX(segment.x1), toY(segment.y1), toX(segment.x2), toY(segment.y2), toX(segment.x), toY(segment.y));
        } else m.FPDFPath_Close(handle);
      }

      const { stroke } = command;

      m.FPDFPageObj_SetStrokeColor(
        handle,
        Math.round(stroke.color.r * 255),
        Math.round(stroke.color.g * 255),
        Math.round(stroke.color.b * 255),
        Math.round(stroke.opacity * 255),
      );
      m.FPDFPageObj_SetStrokeWidth(handle, stroke.width);
      m.FPDFPageObj_SetLineCap(handle, stroke.lineCap === "round" ? FPDF_LINECAP_ROUND : FPDF_LINECAP_BUTT);
      m.FPDFPageObj_SetLineJoin(handle, stroke.lineJoin === "round" ? FPDF_LINEJOIN_ROUND : FPDF_LINEJOIN_MITER);
      if (command.fill !== null) setFill(handle, command.fill);
      m.FPDFPath_SetDrawMode(handle, command.fill === null ? FPDF_FILLMODE_NONE : FPDF_FILLMODE_WINDING, true);
      if (command.blendMode === "multiply") m.FPDFPageObj_SetBlendMode(handle, "Multiply");
    }

    const { rotation } = command;

    if (rotation !== undefined && rotation.angle % 360 !== 0) {
      // Clockwise as seen is a negative angle in user space, where y grows up.
      const radians = (-rotation.angle * Math.PI) / 180;
      const cos = Math.cos(radians);
      const sin = Math.sin(radians);
      const centerX = toX(rotation.center.x);
      const centerY = toY(rotation.center.y);

      m.FPDFPageObj_Transform(handle, cos, sin, -sin, cos, centerX - cos * centerX + sin * centerY, centerY - sin * centerX - cos * centerY);
    }

    m.FPDFPage_InsertObject(page, handle);
  }

  async function save(paint: PaintByPageId): Promise<Uint8Array> {
    const document = api.openDocument(currentBytes);

    try {
      for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        const commandList = paint[`page-${pageIndex + 1}`] ?? [];

        if (commandList.length === 0) continue;

        api.withPage(document, pageIndex, (page) => {
          const view = api.viewBox(page);

          for (const command of commandList) paintCommand(page, view, command);
          m.FPDFPage_GenerateContent(page);
        });
      }

      return api.saveDocument(document);
    } finally {
      api.closeDocument(document);
    }
  }

  function checkedPageIndex(pageId: PageId): number {
    const pageIndex = pageIndexForId(pageId);

    if (pageIndex < 0 || pageIndex >= pageCount) {
      throw new EngineError("page-not-found", { message: `writer has no page ${pageId}` });
    }

    return pageIndex;
  }

  return {
    getBytes: () => currentBytes,
    renderPageText: async (pageId, textList) => {
      const pageIndex = checkedPageIndex(pageId);
      const entryList = textList.map((text) => toEntry(pageIndex, text));
      const changedText = changedTextOf(entryList);
      const next = new Map(textByPage).set(pageIndex, entryList);
      const { bytes: nextBytes, fallbackList } = await build(next, changedText);

      // Only now, with the whole document built: a refusal above leaves the page and the bytes as they were.
      textByPage = next;
      currentBytes = nextBytes;
      // Every page is rebuilt each time; only this page's fallbacks are this change's.
      for (const degradation of fallbackList) {
        if (degradation.facts.pageIndex === pageIndex) onDegraded?.(degradation);
      }
    },
    measureText: (pageId, text) => textBounds(toEntry(checkedPageIndex(pageId), text)),
    save,
    close: () => {
      for (const font of measureFontByFace.values()) m.FPDFFont_Close(font);
      m.FPDF_ClosePage(measurePage);
      api.closeDocument(measureDoc);
      api.dispose();
    },
  };
}

