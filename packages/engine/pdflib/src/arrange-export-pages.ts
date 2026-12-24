import { PDFArray, PDFDict, PDFName, PDFNumber, PDFRef, degrees, type PDFDocument, type PDFPage } from "pdf-lib";
import type { ExportPage } from "@editor/engine-contract/document-writer";
import type { PageId } from "@editor/engine-contract/page";
import { EngineError } from "./engine-error";

/** What a page may take from the nodes above it in the page tree (PDF 32000-1, 7.7.3.4). */
const INHERITABLE_KEY_LIST = ["Resources", "MediaBox", "CropBox", "Rotate"].map((key) => PDFName.of(key));

/** The annotation dictionaries a page carries. */
function annotationDictSetOf(page: PDFPage): Set<PDFDict> {
  const annots = page.node.Annots();
  const dictSet = new Set<PDFDict>();

  for (let index = 0; index < (annots?.size() ?? 0); index += 1) {
    const annot = annots?.lookup(index);

    if (annot instanceof PDFDict) dictSet.add(annot);
  }

  return dictSet;
}

/**
 * Takes out of the form the file's own fields that live only on dropped pages: their widgets go with the page, and a
 * field left in the form without any would still be listed, filled in and submitted. A field with a widget on a kept
 * page stays. The core never sends fields for a dropped page, so only the file's own can be left like this.
 */
function dropFieldsOfDroppedPages(exportDoc: PDFDocument, droppedPageList: readonly PDFPage[], keptPageList: readonly PDFPage[]): void {
  if (droppedPageList.length === 0 || !exportDoc.catalog.has(PDFName.of("AcroForm"))) return;

  const form = exportDoc.getForm();
  const droppedDictSet = new Set(droppedPageList.flatMap((page) => [...annotationDictSetOf(page)]));
  const keptDictSet = new Set(keptPageList.flatMap((page) => [...annotationDictSetOf(page)]));

  for (const field of form.getFields()) {
    const widgetDictList = field.acroField.getWidgets().map((widget) => widget.dict);
    const livesOnlyOnDropped =
      widgetDictList.some((dict) => droppedDictSet.has(dict)) && !widgetDictList.some((dict) => keptDictSet.has(dict));

    if (livesOnlyOnDropped) form.acroForm.removeField(field.acroField);
  }
}

/**
 * Makes the page tree one node holding `pageList` in order. Each page first takes what it inherited from the nodes it
 * leaves, so it looks the same under its new parent.
 */
function rebuildPageTree(exportDoc: PDFDocument, pageList: readonly PDFPage[]): void {
  const pagesRef = exportDoc.catalog.get(PDFName.of("Pages"));

  if (!(pagesRef instanceof PDFRef)) throw new EngineError("internal", { message: "the export copy has no page tree reference" });

  for (const page of pageList) {
    for (const key of INHERITABLE_KEY_LIST) {
      if (page.node.has(key)) continue;

      const inherited = page.node.getInheritableAttribute(key);

      if (inherited !== undefined) page.node.set(key, inherited);
    }
    page.node.setParent(pagesRef);
  }

  const pagesDict = exportDoc.catalog.Pages();

  pagesDict.set(PDFName.of("Kids"), PDFArray.withContext(exportDoc.context));
  pageList.forEach((page) => pagesDict.Kids().push(page.ref));
  pagesDict.set(PDFName.of("Count"), PDFNumber.of(pageList.length));
}

/**
 * Gives the export copy the pages `pageList` asks for: in its order, each turned as it says, the rest dropped.
 * `exportPageById` holds every page of the copy, painted and with its fields. The page tree is rebuilt only when the
 * order or the set of pages changed.
 */
export function arrangeExportPages(
  exportDoc: PDFDocument,
  exportPageById: ReadonlyMap<PageId, PDFPage>,
  pageList: readonly ExportPage[],
): void {
  const keptPageList = pageList.map(({ pageId }) => {
    const page = exportPageById.get(pageId);

    if (page === undefined) throw new EngineError("page-not-found", { message: `the export copy has no page ${pageId}` });

    return page;
  });

  if (new Set(keptPageList).size !== keptPageList.length) {
    throw new EngineError("internal", { message: "the export page list names a page twice" });
  }

  const filePageList = [...exportPageById.values()];
  const keptPageSet = new Set(keptPageList);
  const droppedPageList = filePageList.filter((page) => !keptPageSet.has(page));
  const isFileOrder = droppedPageList.length === 0 && keptPageList.every((page, index) => page === filePageList[index]);

  dropFieldsOfDroppedPages(exportDoc, droppedPageList, keptPageList);
  pageList.forEach(({ turn }, index) => {
    const page = keptPageList[index];

    if (page !== undefined && page.getRotation().angle !== turn) page.setRotation(degrees(turn));
  });

  if (!isFileOrder) rebuildPageTree(exportDoc, keptPageList);
}
