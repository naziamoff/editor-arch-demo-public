import type { ObjectBounds, PageId, Point } from "./page";

/**
 * Everything the writer is told and asked. It turns a description of a page's text into PDF bytes and paints what
 * it is given on export; it keeps no document model, no ids and no history. The core owns all of that: it says
 * what each page's text should be, and undo is the core asking for an earlier description again.
 */

/** One piece of text the page should show. */
export interface PageText {
  /**
   * Which of the file's own runs this is: its index in the page's `PdfSource` text run list. Null for text added in
   * the editor. A file run that no entry names is removed from the page.
   */
  sourceIndex: number | null;
  text: string;
  fontSize: number;
  /** Where the text's box starts. A file run given a place other than its own is redrawn there. */
  position: Point;
}

/** 0–1 per channel. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Turns a command about a point, as a turned mark is painted: the writer wraps the command in the rotation. */
export interface PaintRotation {
  /** Degrees, clockwise as seen on the page. */
  angle: number;
  /** In view space. */
  center: Point;
}

/**
 * Coordinates are page units in view space: the origin at the page's top-left corner, y growing down, as the
 * editor draws. The writer maps them into its own user space.
 */
export interface FillRectPaint {
  kind: "fill-rect";
  x: number;
  y: number;
  width: number;
  height: number;
  color: Rgb;
  /** 0–1. */
  opacity: number;
  rotation?: PaintRotation;
}

export interface PathStroke {
  color: Rgb;
  width: number;
  /** 0–1. */
  opacity: number;
  lineCap: "butt" | "round";
  lineJoin: "miter" | "round";
}

export interface PathPaint {
  kind: "path";
  /** SVG path data in view space. */
  pathData: string;
  stroke: PathStroke;
  /** Null strokes the path only. */
  fill: Rgb | null;
  blendMode: "normal" | "multiply";
  rotation?: PaintRotation;
}

export type PaintCommand = FillRectPaint | PathPaint;

/** Paint for each page, in order: later commands paint over earlier ones. A page without an entry gets none. */
export type PaintByPageId = Readonly<Record<PageId, readonly PaintCommand[]>>;

export interface DocumentWriter {
  /** The file as it stands: the same array until `renderPageText` rewrites a page. */
  getBytes(): Uint8Array;
  /**
   * Rebuilds the page from the file's original content so it shows exactly `textList`, and returns the box each
   * entry takes as it was set, in the same order. All or nothing: if it throws, the page and the bytes stay as they
   * were. A file run nobody changed keeps the box the reader gave it (`PdfSourceTextRun`), so a page never rebuilt
   * needs no writer to be measured.
   */
  renderPageText(pageId: PageId, textList: readonly PageText[]): Promise<ObjectBounds[]>;
  /**
   * The box the text would take on the page, as the writer would set it. Asynchronous like every other call, so
   * the writer can run off the main thread: what is already on the page comes back from `renderPageText`.
   */
  measureText(pageId: PageId, text: PageText): Promise<ObjectBounds>;
  /** The file as it stands, with `paint` painted over a copy of its pages. The live document stays as it was. */
  save(paint: PaintByPageId): Promise<Uint8Array>;
  close(): void;
}
