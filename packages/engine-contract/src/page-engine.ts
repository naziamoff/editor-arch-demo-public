/** A PDF file as the core sees it: a name and the bytes, with no browser or Node file type. */
export interface PdfFile {
  name: string;
  bytes: Uint8Array;
}

/**
 * Byte work a page operation asks the engine for. The operation decides which pages go where,
 * in what order and under what name; the engine only reads and writes PDF bytes.
 */
export interface PageEngine {
  countPages(bytes: Uint8Array): Promise<number>;
  /** A new PDF made of the given zero-based pages, in the given order. */
  extractPages(bytes: Uint8Array, pageIndexList: number[]): Promise<Uint8Array>;
  /** A new PDF made of every page of every document, in list order. */
  concatDocuments(byteList: Uint8Array[]): Promise<Uint8Array>;
}
