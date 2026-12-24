import { useCallback } from "react";
import type { ChangeKind } from "@editor/document/model/change-kind";
import type { SubmitChange } from "../model/submit-change";
import { useDocumentSession } from "./DocumentSessionProvider";

/**
 * Submits a change and resolves as soon as the session has taken it. A refused change rejects, so feature models
 * skip their host event (see `SubmitChange`); the session the editor gets has already reported it. It does not wait
 * for the canvas: a preview held until the change shows needs `useSubmitChangeAndWaitForPaint`.
 */
export function useSubmitChange(): SubmitChange {
  const session = useDocumentSession();

  return useCallback(
    <TPayload,>(kind: ChangeKind<TPayload>, payload: TPayload): Promise<void> => session.submitChange(kind, payload),
    [session],
  );
}
