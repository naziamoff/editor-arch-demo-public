import type { PageEngine, PdfFile } from "@editor/engine-contract/page-engine";

export function createMergedFileName(firstFileName: string | undefined): string {
  if (firstFileName === undefined) return "merged.pdf";

  return `${firstFileName.replace(/\.pdf$/i, "")}-merged.pdf`;
}

/** One file with every page of every file, in list order, named after the first file. */
export async function mergeDocuments(engine: PageEngine, fileList: PdfFile[]): Promise<PdfFile> {
  return {
    name: createMergedFileName(fileList[0]?.name),
    bytes: await engine.concatDocuments(fileList.map((file) => file.bytes)),
  };
}
