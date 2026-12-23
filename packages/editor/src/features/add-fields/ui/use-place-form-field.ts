import { useCallback } from "react";
import type { FormFieldKind, PageId, Point } from "@editor/document/model/primitive";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { FORM_FIELD_KIND_LIST } from "../config/form-field-kind";
import { addFormField, type AddFormFieldVia } from "../model/add-form-field";
import { nextOrdinal, placeFormField } from "../model/place-form-field";

/**
 * Puts a new field of a kind on a page, centred on a point, and picks it, so its bar is at hand. The number it is
 * given counts the fields of its kind on every page.
 */
export function usePlaceFormField() {
  const readSnapshot = useReadDocumentSnapshot();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const { selectObject } = useSelectionActions();

  return useCallback(
    (kind: FormFieldKind, pageId: PageId, center: Point, via: AddFormFieldVia) => {
      const snapshot = readSnapshot();
      const page = snapshot.pageById[pageId];
      const entry = FORM_FIELD_KIND_LIST.find((candidate) => candidate.kind === kind);

      if (page === undefined || entry === undefined) return;

      const allObjectList = snapshot.pageIdList.flatMap((id) => snapshot.pageById[id]?.objectList ?? []);
      const field = placeFormField(kind, entry, center, page, nextOrdinal(allObjectList, kind));
      const idSetBefore = new Set(page.objectList.map((pageObject) => pageObject.id));

      fireAndForget(async () => {
        await addFormField(
          { commitChange: submitChange, notifyHostAboutEvent },
          { pageId, field },
          { pageIndex: snapshot.pageIdList.indexOf(pageId), via },
        );

        const added = readSnapshot().pageById[pageId]?.objectList.find((pageObject) => !idSetBefore.has(pageObject.id));

        if (added !== undefined) selectObject({ pageId, objectId: added.id });
      });
    },
    [readSnapshot, submitChange, notifyHostAboutEvent, fireAndForget, selectObject],
  );
}
