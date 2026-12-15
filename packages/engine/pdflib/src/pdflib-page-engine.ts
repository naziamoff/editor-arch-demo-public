import { PDFDocument } from "pdf-lib";
import type { PageEngine } from "@editor/engine-contract/page-engine";
import { copyBytes } from "./copy-bytes";
import { loadPdfWithFault } from "./load-pdf-with-fault";

async function appendPages(
  output: PDFDocument,
  bytes: Uint8Array,
  options: { pageIndexList?: number[]; fileIndex?: number } = {},
): Promise<void> {
  const source = await loadPdfWithFault(bytes, { fileIndex: options.fileIndex });
  const pageIndexList = options.pageIndexList;
  const copiedPageList = await output.copyPages(source, pageIndexList ?? source.getPageIndices());

  for (const copiedPage of copiedPageList) output.addPage(copiedPage);
}

/** pdf-lib side of the core's page operations: reads and writes bytes, decides nothing about pages. */
export const pdflibPageEngine: PageEngine = {
  countPages: async (bytes) => (await loadPdfWithFault(bytes)).getPageCount(),
  extractPages: async (bytes, pageIndexList) => {
    const output = await PDFDocument.create();

    await appendPages(output, bytes, { pageIndexList });

    return copyBytes(await output.save());
  },
  concatDocuments: async (byteList) => {
    const output = await PDFDocument.create();

    for (const [fileIndex, bytes] of byteList.entries()) await appendPages(output, bytes, { fileIndex });

    return copyBytes(await output.save());
  },
};
