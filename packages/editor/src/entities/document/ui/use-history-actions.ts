import { useMemo } from "react";
import { useDocumentSession } from "./DocumentSessionProvider";

export function useHistoryActions() {
  const session = useDocumentSession();

  return useMemo(() => {
    const step = async (direction: "undo" | "redo") => {
      // The history feature relies on the rejection to skip its analytics event.
      await (direction === "undo" ? session.undo() : session.redo());
    };

    return { undo: () => step("undo"), redo: () => step("redo") };
  }, [session]);
}
