import type { PageId, PageTurn } from "./page";

export interface PdfSourceTextRun {
  position: { x: number; y: number };
  width: number;
  height: number;
  fontSize: number;
  str: string;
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
