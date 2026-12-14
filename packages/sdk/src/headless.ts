import { mergeDocuments } from "@editor/document/operations/merge";
import type { PdfFile } from "@editor/engine-contract/page-engine";
import { splitDocument } from "@editor/document/operations/split";
import { pdflibPageEngine } from "@editor/engine-writer/pdflib-page-engine";
import type { HeadlessExecutor } from "./contract/headless";

export type * from "./contract/failure";
/** Turns the error a headless call rejected with into the same failure `onError` reports carry. */
export { describeFailure, EditorError } from "./error-reporting/describe-failure";

const PDF_TYPE = "application/pdf";

async function toPdfFile(file: File): Promise<PdfFile> {
  const buffer = await file.arrayBuffer();

  return { name: file.name, bytes: new Uint8Array(buffer) };
}

function toFile({ name, bytes }: PdfFile, type: string): File {
  const copy = new Uint8Array(bytes.byteLength);

  copy.set(bytes);

  return new File([copy as BlobPart], name, { type });
}

// The sdk only plugs the pdf-lib adapter into the core operations and turns File into bytes and back.
export const headlessExecutor: HeadlessExecutor = {
  split: async (file, pageRangeList) => {
    const partList = await splitDocument(pdflibPageEngine, await toPdfFile(file), pageRangeList);

    return partList.map((part) => toFile(part, file.type || PDF_TYPE));
  },
  merge: async (fileList) => {
    const merged = await mergeDocuments(pdflibPageEngine, await Promise.all(fileList.map(toPdfFile)));

    return toFile(merged, fileList[0]?.type || PDF_TYPE);
  },
};
