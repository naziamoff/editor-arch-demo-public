import { EngineError, toLoadError } from "./engine-error";
import type { PdfiumModule } from "./init-pdfium";

export interface OpenDocument {
  handle: number;
  /** PDFium reads a loaded file in place, so its bytes stay allocated until the document is closed. */
  bytesPointer: number;
}

/** The page box the editor's view space is laid out in: user space → view space is a flip inside it. */
export interface ViewBox {
  left: number;
  bottom: number;
  top: number;
}

/**
 * The few things every caller of PDFium's C API needs: wasm memory, UTF-16 strings, out-parameters, and opening and
 * saving documents. Out-parameters land in one scratch block, so read each answer before the next call.
 */
export class PdfiumApi {
  readonly scratch: number;

  constructor(readonly m: PdfiumModule) {
    this.scratch = this.malloc(64);
  }

  malloc(size: number): number {
    return this.m.pdfium.wasmExports.malloc(size);
  }

  free(pointer: number): void {
    this.m.pdfium.wasmExports.free(pointer);
  }

  /** Read afresh on every use: when wasm memory grows, the old view is detached. The package's types omit it. */
  heap(): Uint8Array {
    return (this.m.pdfium as unknown as { HEAPU8: Uint8Array }).HEAPU8;
  }

  read(offset: number, type: "i32" | "float" | "double"): number {
    return this.m.pdfium.getValue(this.scratch + offset, type) as number;
  }

  /** Runs `use` with `text` as a NUL-terminated UTF-16 string in wasm memory. */
  withUtf16<TResult>(text: string, use: (pointer: number) => TResult): TResult {
    const size = (text.length + 1) * 2;
    const pointer = this.malloc(size);

    try {
      this.m.pdfium.stringToUTF16(text, pointer, size);

      return use(pointer);
    } finally {
      this.free(pointer);
    }
  }

  /** Runs `use` with a copy of `bytes` in wasm memory. */
  withBytes<TResult>(bytes: Uint8Array, use: (pointer: number) => TResult): TResult {
    const pointer = this.malloc(Math.max(1, bytes.length));

    try {
      this.heap().set(bytes, pointer);

      return use(pointer);
    } finally {
      this.free(pointer);
    }
  }

  openDocument(bytes: Uint8Array): OpenDocument {
    const bytesPointer = this.malloc(Math.max(1, bytes.length));

    this.heap().set(bytes, bytesPointer);

    const handle = this.m.FPDF_LoadMemDocument(bytesPointer, bytes.length, "");

    if (handle === 0) {
      const errorCode = this.m.FPDF_GetLastError();

      this.free(bytesPointer);
      throw toLoadError(errorCode);
    }

    return { handle, bytesPointer };
  }

  closeDocument(document: OpenDocument): void {
    this.m.FPDF_CloseDocument(document.handle);
    if (document.bytesPointer !== 0) this.free(document.bytesPointer);
  }

  /** A document made here rather than loaded: nothing to keep allocated. */
  newDocument(): OpenDocument {
    return { handle: this.m.FPDF_CreateNewDocument(), bytesPointer: 0 };
  }

  /** The whole file as it stands, written out afresh. */
  saveDocument(document: OpenDocument): Uint8Array {
    const writer = this.m.PDFiumExt_OpenFileWriter();

    try {
      if (!this.m.PDFiumExt_SaveAsCopy(document.handle, writer)) throw new Error("PDFium could not save the file");

      const size = this.m.PDFiumExt_GetFileWriterSize(writer);
      const pointer = this.malloc(size);

      try {
        this.m.PDFiumExt_GetFileWriterData(writer, pointer, size);

        return this.heap().slice(pointer, pointer + size);
      } finally {
        this.free(pointer);
      }
    } finally {
      this.m.PDFiumExt_CloseFileWriter(writer);
    }
  }

  /** Runs `use` with the page loaded, and closes the page after. Throws `page-not-found` when there is no such page. */
  withPage<TResult>(document: OpenDocument, pageIndex: number, use: (page: number) => TResult): TResult {
    const page = this.m.FPDF_LoadPage(document.handle, pageIndex);

    if (page === 0) throw new EngineError("page-not-found", { message: `the file has no page ${pageIndex + 1}` });

    try {
      return use(page);
    } finally {
      this.m.FPDF_ClosePage(page);
    }
  }

  /** The crop box, or the media box when the page has none: where pdf.js and PDFium lay the page out. */
  viewBox(page: number): ViewBox {
    const s = this.scratch;
    const hasCrop = this.m.FPDFPage_GetCropBox(page, s, s + 4, s + 8, s + 12);

    if (!hasCrop) this.m.FPDFPage_GetMediaBox(page, s, s + 4, s + 8, s + 12);

    // left, bottom, right, top.
    return { left: this.read(0, "float"), bottom: this.read(4, "float"), top: this.read(12, "float") };
  }

  /** The text a text object shows, as PDFium decodes it back through its font: what a reader will find. */
  objectText(textObject: number, textPage: number): string {
    const size = this.m.FPDFTextObj_GetText(textObject, textPage, 0, 0);

    if (size <= 2) return "";

    const pointer = this.malloc(size);

    try {
      this.m.FPDFTextObj_GetText(textObject, textPage, pointer, size);

      return this.m.pdfium.UTF16ToString(pointer);
    } finally {
      this.free(pointer);
    }
  }

  baseFontName(font: number): string {
    const size = this.m.FPDFFont_GetBaseFontName(font, 0, 0);

    if (size <= 1) return "";

    const pointer = this.malloc(size);

    try {
      this.m.FPDFFont_GetBaseFontName(font, pointer, size);

      return this.m.pdfium.UTF8ToString(pointer);
    } finally {
      this.free(pointer);
    }
  }

  setText(textObject: number, text: string): boolean {
    return this.withUtf16(text, (pointer) => this.m.FPDFText_SetText(textObject, pointer));
  }

  dispose(): void {
    this.free(this.scratch);
  }
}
