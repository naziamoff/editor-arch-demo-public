import type { FormFieldObject, PageId, PageObject } from "@editor/document/model/primitive";

export interface FormFieldListEntry {
  pageId: PageId;
  pageIndex: number;
  field: FormFieldObject;
}

/** Every form field of the file, page by page, each page's in the order they were put there. */
export function listFormFields(
  pageIdList: readonly PageId[],
  pageById: Readonly<Record<PageId, { objectList: readonly PageObject[] } | undefined>>,
): FormFieldListEntry[] {
  return pageIdList.flatMap((pageId, pageIndex) =>
    (pageById[pageId]?.objectList ?? []).flatMap((pageObject) => (pageObject.type === "form-field" ? [{ pageId, pageIndex, field: pageObject }] : [])),
  );
}
