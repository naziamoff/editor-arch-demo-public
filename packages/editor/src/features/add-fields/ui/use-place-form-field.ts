import { useCallback } from "react";
import type { FormFieldKind, PageId, Point } from "@editor/document/model/primitive";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { FORM_FIELD_KIND_LIST } from "../config/form-field-kind";
import { addFormField, type AddFormFieldVia } from "../model/add-form-field";
import { placeFormField } from "../model/place-form-field";
import { useInsertFormField } from "./use-insert-form-field";

/** Puts a new field of a kind on a page, centred on a point, and picks it, so its bar is at hand. */
export function usePlaceFormField() {
  const readSnapshot = useReadDocumentSnapshot();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const { insertAndSelect, nextOrdinalOf, nextRadioGroupOf } = useInsertFormField();

  return useCallback(
    (kind: FormFieldKind, pageId: PageId, center: Point, via: AddFormFieldVia) => {
      const snapshot = readSnapshot();
      const page = snapshot.pageById[pageId];
      const entry = FORM_FIELD_KIND_LIST.find((candidate) => candidate.kind === kind);

      if (page === undefined || entry === undefined) return;

      const radioGroup = kind === "radio" ? nextRadioGroupOf() : null;
      const field = placeFormField(kind, entry, center, page, nextOrdinalOf(kind), radioGroup, page.turn);

      insertAndSelect(pageId, () =>
        addFormField(
          { commitChange: submitChange, notifyHostAboutEvent },
          { pageId, field },
          { pageIndex: snapshot.pageIdList.indexOf(pageId), via },
        ),
      );
    },
    [readSnapshot, submitChange, notifyHostAboutEvent, insertAndSelect, nextOrdinalOf, nextRadioGroupOf],
  );
}
