import type { PageId } from "./page";
import type { PdfSource } from "./pdf-source";

export interface RenderPageOptions {
  scale: number;
  devicePixelRatio: number;
  /** Aborting stops the render as soon as the engine can; the returned promise then rejects. */
  signal?: AbortSignal;
}

/**
 * Everything the editor asks of the reader: the file's pages and text as `PdfSource`, and a page drawn onto a surface.
 * The sdk creates one per opened file and swaps its bytes in after each rewrite; nothing else sees which engine it is.
 * `TSurface` is what the page is drawn on, `HTMLCanvasElement` in the browser: the contract itself stays free of the DOM.
 */
export interface PdfReader<TSurface> {
  /** Extracts page geometry and text runs. Walks every page, so call it once, not per edit. */
  readPdfSource(): Promise<PdfSource>;
  /** Sizes the surface to the page at `scale × devicePixelRatio` and draws the page on it. */
  renderPage(pageId: PageId, surface: TSurface, options: RenderPageOptions): Promise<void>;
  /** Swaps in new bytes for rendering. Cheap: no text extraction. */
  refresh(bytes: Uint8Array): Promise<void>;
  close(): void;
}

