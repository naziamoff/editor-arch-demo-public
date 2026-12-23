import { useCallback } from "react";
import type { DocumentSnapshot } from "@editor/document/model/document-session";
import { useDocumentSession } from "./DocumentSessionProvider";

/**
 * Reads the document as it stands, when called: for an action that needs it at the moment it happens (the next
 * number for a new object, what a change added), without re-rendering on every change the way `useDocumentValue` would.
 */
export function useReadDocumentSnapshot(): () => DocumentSnapshot {
  const session = useDocumentSession();

  return useCallback(() => session.getSnapshot(), [session]);
}
