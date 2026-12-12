import { createContext, useContext, type ReactNode } from "react";
import type { DocumentSession } from "@editor/document/model/document-session";

const DocumentSessionContext = createContext<DocumentSession | null>(null);

interface DocumentSessionProviderProps {
  session: DocumentSession;
  children: ReactNode;
}

export function DocumentSessionProvider({ session, children }: DocumentSessionProviderProps) {
  return <DocumentSessionContext.Provider value={session}>{children}</DocumentSessionContext.Provider>;
}

export function useDocumentSession(): DocumentSession {
  const session = useContext(DocumentSessionContext);

  if (session === null) {
    throw new Error("DocumentSessionProvider is missing");
  }

  return session;
}
