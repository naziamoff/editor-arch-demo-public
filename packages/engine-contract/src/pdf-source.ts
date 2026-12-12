import type { PageId } from "./page";

export interface PdfSourceTextRun {
  position: { x: number; y: number };
  width: number;
  height: number;
  fontSize: number;
  str: string;
}

export interface PdfSourcePage {
  id: PageId;
  width: number;
  height: number;
  pdfPageHeight: number;
  textRunList: PdfSourceTextRun[];
}

export interface PdfSource {
  rawBytes: Uint8Array;
  pageList: PdfSourcePage[];
}
