import { useCallback } from "react";
import type { PageId } from "@editor/document/model/primitive";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import type { MovePages } from "@/shared/config/feature-definition";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { movePages } from "../model/move-pages";

/** The grid's way to move pages: the change and the host event are here, the gesture and its motion are the grid's. */
export function useMovePages(): MovePages {
  const submitChange = useSubmitChange();
  const readSnapshot = useReadDocumentSnapshot();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();

  return useCallback(
    (pageIdList: readonly PageId[], beforePageId: PageId | null) =>
      movePages({ commitChange: submitChange, notifyHostAboutEvent, readSnapshot }, pageIdList, beforePageId),
    [submitChange, notifyHostAboutEvent, readSnapshot],
  );
}
