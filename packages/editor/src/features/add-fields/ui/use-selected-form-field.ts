import type { FormFieldObject, PageId } from "@editor/document/model/primitive";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useSelectedObject } from "@/entities/selection/ui/use-selected-object";

/** The selected object when it is a form field, with its page; null otherwise. */
export function useSelectedFormField(): { pageId: PageId; field: FormFieldObject } | null {
  const selectedObject = useSelectedObject();
  const field = useDocumentValue((snapshot) => {
    if (selectedObject === null) return null;

    const pageObject = snapshot.pageById[selectedObject.pageId]?.objectList.find((candidate) => candidate.id === selectedObject.objectId);

    return pageObject?.type === "form-field" ? pageObject : null;
  });

  return selectedObject === null || field === null ? null : { pageId: selectedObject.pageId, field };
}
