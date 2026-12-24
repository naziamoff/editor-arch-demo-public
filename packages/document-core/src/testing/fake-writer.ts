import type { DocumentWriter, ExportPage, FormFieldsByPageId, PageText, PaintByPageId } from "@editor/engine-contract/document-writer";
import type { PageId } from "@editor/engine-contract/page";
import type { PdfSource } from "@editor/engine-contract/pdf-source";

export interface FakeWriterOptions {
  /** Makes `renderPageText` refuse, as the real writer does when it cannot set some text. */
  refuse?(pageId: PageId, textList: readonly PageText[]): boolean;
}

export interface FakeWriter extends DocumentWriter {
  /** The text each page shows now, as the last `renderPageText` set it; a page never rendered is absent. */
  renderedTextByPageId: Map<PageId, readonly PageText[]>;
  /** Every `renderPageText` call that succeeded, in order. */
  renderedPageIdList: PageId[];
  /** What each `save` was asked to paint, in call order. */
  savedPaintList: PaintByPageId[];
  /** The form fields each `save` was asked to add, in call order. */
  savedFormFieldsList: FormFieldsByPageId[];
  /** The pages each `save` was asked to keep, in call order; undefined when it was not given any. */
  savedPageListList: (readonly ExportPage[] | undefined)[];
  /** The password each `save` was asked to lock the file with, in call order. */
  savedPasswordList: (string | null)[];
}

export function createFakeWriter({ refuse }: FakeWriterOptions = {}): FakeWriter {
  const renderedTextByPageId = new Map<PageId, readonly PageText[]>();
  const renderedPageIdList: PageId[] = [];
  const savedPaintList: PaintByPageId[] = [];
  const savedFormFieldsList: FormFieldsByPageId[] = [];
  const savedPageListList: (readonly ExportPage[] | undefined)[] = [];
  const savedPasswordList: (string | null)[] = [];
  // Mirrors the real writer: a new array each time a page is rewritten, the same one otherwise.
  let bytes = new Uint8Array();

  return {
    renderedTextByPageId,
    renderedPageIdList,
    savedPaintList,
    savedFormFieldsList,
    savedPageListList,
    savedPasswordList,
    getBytes: () => bytes,
    renderPageText: async (pageId, textList) => {
      if (refuse?.(pageId, textList) === true) {
        throw Object.assign(new Error(`cannot set the text of ${pageId}`), {
          fault: { layer: "engine", code: "no-glyph", facts: {} },
        });
      }

      renderedTextByPageId.set(pageId, textList);
      renderedPageIdList.push(pageId);
      bytes = new Uint8Array();
    },
    measureText: (_pageId, { text, fontSize }) => ({
      width: text.length * fontSize * 0.55,
      height: Math.max(1, Math.round(fontSize * 1.2)),
    }),
    save: async (paint, formFields, pageList, password) => {
      savedPaintList.push(paint);
      savedFormFieldsList.push(formFields);
      savedPageListList.push(pageList);
      savedPasswordList.push(password ?? null);

      return new Uint8Array();
    },
    close: () => undefined,
  };
}

/** A file whose pages have the given text runs (three empty pages by default), as the reader would report it. */
export function fakePdfSource(textByPage: readonly (readonly string[])[] = [[], [], []]): PdfSource {
  return {
    rawBytes: new Uint8Array(),
    pageList: textByPage.map((strList, pageIndex) => ({
      id: `page-${pageIndex + 1}`,
      width: 420,
      height: 594,
      turn: 0,
      pdfPageHeight: 594,
      textRunList: strList.map((str, index) => ({
        position: { x: 40, y: 40 + index * 20 },
        width: str.length * 6,
        height: 12,
        fontSize: 12,
        str,
      })),
    })),
  };
}
