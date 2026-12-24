import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { FieldFill } from "../model/fill-changes";
import { fillFormField, pickRadioButton } from "../model/fill-form-field";
import { fillStopList, focusFieldOf, stopIndexOf, type FillStop, type PlacedField } from "../model/fill-stops";
import { useFillStore } from "./use-fill-store";

/** Filling in a field, and moving between the stops of the form, from the page's controls and the bar alike. */
export function useFillActions() {
  const store = useFillStore();
  const readSnapshot = useReadDocumentSnapshot();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const deps = { commitChange: submitChange, notifyHostAboutEvent };

  /** The stops as the document stands now, not as it stood at the last render: a field may just have been filled. */
  const readStopList = (): FillStop[] => {
    const snapshot = readSnapshot();

    return fillStopList(snapshot.pageIdList, (pageId) => snapshot.pageById[pageId]?.objectList ?? [], (pageId) => snapshot.pageById[pageId]);
  };

  const goToStop = (stop: FillStop | undefined) => {
    const target = stop === undefined ? undefined : focusFieldOf(stop);

    if (target !== undefined) store.getState().goTo(target.field.id);
  };

  return {
    readStopList,
    goToStop,
    /** The next stop, or the previous with -1; past the last comes the first again. */
    step: (by: 1 | -1) => {
      const stopList = readStopList();
      const index = Math.max(0, stopIndexOf(stopList, store.getState().currentFieldId));

      goToStop(stopList[(index + by + stopList.length) % stopList.length]);
    },
    fill: (placed: PlacedField, fill: FieldFill) => fireAndForget(() => fillFormField(deps, placed, fill)),
    pick: (stop: FillStop, placed: PlacedField) => fireAndForget(() => pickRadioButton(deps, stop, placed)),
    deps,
    fireAndForget,
  };
}
