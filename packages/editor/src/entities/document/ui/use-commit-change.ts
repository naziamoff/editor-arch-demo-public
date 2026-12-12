import { useCallback } from "react";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { useReportError } from "@/shared/error-reporting/ErrorReportingProvider";
import { useDocumentSession } from "./DocumentSessionProvider";
import { usePagePaintTracker } from "./RendererProvider";

/** Upper bound on holding a preview: a page that never paints must not leave the UI stuck. */
const PAINT_WAIT_LIMIT_MS = 1500;

/**
 * Applies a change and resolves once every page whose content it changed shows the result on its canvas.
 * Use it when the UI holds a preview of the change (an input, a dragged box) that must stay until then.
 */
export function useCommitChange() {
  const session = useDocumentSession();
  const paintTracker = usePagePaintTracker();
  const reportError = useReportError();

  return useCallback(
    async <TPayload,>(kind: ChangeKind<TPayload>, payload: TPayload): Promise<void> => {
      const before = session.getSnapshot();

      try {
        await session.applyChange(kind, payload);
      } catch (cause) {
        reportError({ code: "change.apply-failed", cause, context: { changeType: kind.type } });
        // Feature models rely on the rejection to skip their analytics event (see `CommitChange`).
        throw cause;
      }

      const after = session.getSnapshot();
      const waitList = after.pageIdList.flatMap((pageId) => {
        const contentRevision = after.pageById[pageId]?.contentRevision ?? 0;

        return contentRevision === before.pageById[pageId]?.contentRevision
          ? []
          : [paintTracker.waitForPaint(pageId, contentRevision)];
      });

      if (waitList.length === 0) return;

      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<void>((resolve) => {
        timeoutId = setTimeout(resolve, PAINT_WAIT_LIMIT_MS);
      });

      await Promise.race([Promise.all(waitList), timeout]);
      clearTimeout(timeoutId);
    },
    [session, paintTracker, reportError],
  );
}
