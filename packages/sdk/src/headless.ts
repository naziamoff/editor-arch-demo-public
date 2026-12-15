import { mergeDocuments } from "@editor/document/operations/merge";
import type { PdfFile } from "@editor/engine-contract/page-engine";
import { splitDocument } from "@editor/document/operations/split";
import { pdflibPageEngine } from "@editor/engine-writer/pdflib-page-engine";
import type { HeadlessExecutor } from "./contract/headless";
import { toEditorError } from "./error-reporting/describe-failure";

export type * from "./contract/failure";
export { EditorError } from "./error-reporting/describe-failure";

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

// The sdk only plugs the pdf-lib adapter into the core operations, turns File into bytes and back, and hands the
// host an `EditorError` instead of whatever the layers below threw.
export const headlessExecutor: HeadlessExecutor = {
  split: async (file, pageRangeList) => {
    try {
      const partList = await splitDocument(pdflibPageEngine, await toPdfFile(file), pageRangeList);

      return partList.map((part) => toFile(part, file.type || PDF_TYPE));
    } catch (error) {
      throw toEditorError(error);
    }
  },
  merge: async (fileList) => {
    try {
      const merged = await mergeDocuments(pdflibPageEngine, await Promise.all(fileList.map(toPdfFile)));

      return toFile(merged, fileList[0]?.type || PDF_TYPE);
    } catch (error) {
      throw toEditorError(error);
    }
  },
};
