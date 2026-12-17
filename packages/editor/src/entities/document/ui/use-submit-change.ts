import { useCallback } from "react";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { useDocumentSession } from "./DocumentSessionProvider";

/**
 * Submits a change and resolves as soon as the session has taken it. A refused change rejects, so feature models
 * skip their host event (see `SubmitChange`); the session the editor gets has already reported it.
 */
export function useSubmitChange() {
  const session = useDocumentSession();

  return useCallback(
    <TPayload,>(kind: ChangeKind<TPayload>, payload: TPayload): Promise<void> => session.submitChange(kind, payload),
    [session],
  );
}
