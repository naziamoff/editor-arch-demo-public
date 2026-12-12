import { useSyncExternalStore } from "react";
import type { DocumentSnapshot } from "@editor/document/model/document-session";
import { useDocumentSession } from "./DocumentSessionProvider";

export function useDocumentValue<TValue>(select: (snapshot: DocumentSnapshot) => TValue): TValue {
  const session = useDocumentSession();

  return useSyncExternalStore(session.subscribe, () => select(session.getSnapshot()));
}
