import { useMemo } from "react";
import { useDocumentSession } from "./DocumentSessionProvider";

/** A refused step rejects, so the history feature skips its analytics event; the session has already reported it. */
export function useHistoryActions() {
  const session = useDocumentSession();

  return useMemo(() => ({ undo: () => session.undo(), redo: () => session.redo() }), [session]);
}
