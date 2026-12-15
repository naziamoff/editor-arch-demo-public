import type { PageEngine, PdfFile } from "@editor/engine-contract/page-engine";
import { DocumentError } from "../model/document-error";

export interface PageRange {
  from: number;
  to: number;
}

export function createPartFileName(fileName: string, partIndex: number): string {
  const baseName = fileName.replace(/\.pdf$/i, "");

  return `${baseName}-part-${partIndex + 1}.pdf`;
}

export function toPageIndexList({ from, to }: PageRange): number[] {
  return Array.from({ length: to - from + 1 }, (_, offset) => from - 1 + offset);
}

/**
 * One part per range; pages outside the document are left out of their part. A range with no page of the document
 * in it is refused: an empty part is never what the caller asked for.
 */
export async function splitDocument(engine: PageEngine, file: PdfFile, pageRangeList: PageRange[]): Promise<PdfFile[]> {
  const pageCount = await engine.countPages(file.bytes);
  const partList: PdfFile[] = [];

  for (const [partIndex, pageRange] of pageRangeList.entries()) {
    const pageIndexList = toPageIndexList(pageRange).filter((pageIndex) => pageIndex >= 0 && pageIndex < pageCount);

    if (pageIndexList.length === 0) {
      throw new DocumentError("page-range-empty", {
        message: `pages ${pageRange.from}-${pageRange.to} are not in a ${pageCount}-page document`,
        facts: { partIndex, from: pageRange.from, to: pageRange.to, pageCount },
      });
    }

    partList.push({
      name: createPartFileName(file.name, partIndex),
      bytes: await engine.extractPages(file.bytes, pageIndexList),
    });
  }

  return partList;
}
