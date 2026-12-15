import { useCallback } from "react";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { useDocumentSession } from "./DocumentSessionProvider";

export function useApplyChange() {
  const session = useDocumentSession();

  return useCallback(
    async <TPayload,>(kind: ChangeKind<TPayload>, payload: TPayload): Promise<void> => {
      // Feature models rely on the rejection to skip their analytics event (see `CommitChange`).
      await session.applyChange(kind, payload);
    },
    [session],
  );
}
