import type { PageId, PageTurn } from "./page";

export interface PdfSourceTextRun {
  position: { x: number; y: number };
  width: number;
  height: number;
  fontSize: number;
  str: string;
  /**
   * Degrees clockwise as seen, about `position`, when the run does not read left to right along the page: text set
   * sideways, as on a page the file turns. `position` is then the top-left corner of the run as read, and `width`
   * and `height` are along and across its line. Left out for upright text.
   */
  rotation?: number;
}

export interface PdfSourcePage {
  id: PageId;
  /** The page's own box, unturned: `width` and `height` do not swap on a page the file turns. */
  width: number;
  height: number;
  turn: PageTurn;
  pdfPageHeight: number;
  textRunList: PdfSourceTextRun[];
}

export interface PdfSource {
  rawBytes: Uint8Array;
  pageList: PdfSourcePage[];
}
