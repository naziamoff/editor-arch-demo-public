import { useCallback } from "react";
import type { FormFieldObject, PageId } from "@editor/document/model/primitive";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { patchFormField, setRadioGroupRequired } from "../model/change-form-field";
import { isRadioButton, nextRadioGroup } from "../model/radio-group";

/** Every radio button of the file with its page. */
function allButtonsOf(snapshot: ReturnType<ReturnType<typeof useReadDocumentSnapshot>>) {
  return snapshot.pageIdList.flatMap((pageId) => (snapshot.pageById[pageId]?.objectList ?? []).filter(isRadioButton).map((button) => ({ pageId, button })));
}

/**
 * Required, and the group a radio button is in. Required of a radio button is its whole group's, on every page, so
 * setting it sets every button of the group; other fields set only themselves.
 */
export function useRadioGroupActions() {
  const readSnapshot = useReadDocumentSnapshot();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();

  const setRequired = useCallback(
    (pageId: PageId, field: FormFieldObject, required: boolean) => {
      const deps = { commitChange: submitChange, notifyHostAboutEvent };

      if (field.fieldKind !== "radio" || field.radioGroup === null) {
        fireAndForget(() => patchFormField(deps, { pageId, objectId: field.id, patch: { required } }));

        return;
      }

      const buttonList = allButtonsOf(readSnapshot())
        .filter(({ button }) => button.radioGroup === field.radioGroup)
        .map(({ pageId: buttonPageId, button }) => ({ pageId: buttonPageId, objectId: button.id }));

      fireAndForget(() => setRadioGroupRequired(deps, { buttonList, required }));
    },
    [readSnapshot, submitChange, notifyHostAboutEvent, fireAndForget],
  );

  /** Moves the button to `group`, or to a new group of its own when null; it takes the Required of the group it joins. */
  const moveToGroup = useCallback(
    (pageId: PageId, field: FormFieldObject, group: number | null) => {
      const allButtonList = allButtonsOf(readSnapshot());
      const radioGroup = group ?? nextRadioGroup(allButtonList.map(({ button }) => button));
      const required = group === null ? field.required : allButtonList.some(({ button }) => button.radioGroup === group && button.required);

      fireAndForget(() =>
        patchFormField({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, objectId: field.id, patch: { radioGroup, required } }),
      );
    },
    [readSnapshot, submitChange, notifyHostAboutEvent, fireAndForget],
  );

  return { setRequired, moveToGroup };
}
