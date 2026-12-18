import { useCallback } from "react";
import type { ChangeKind } from "@editor/document/model/change-kind";
import type { Painted, SubmitChange } from "../model/submit-change";
import { useDocumentSession } from "./DocumentSessionProvider";
import { usePagePaintTracker } from "./RendererProvider";

/** Upper bound on holding a preview: a page that never paints must not leave the UI stuck. */
const PAINT_WAIT_LIMIT_MS = 1500;

/** The only `Painted` there is: the brand exists in types alone, so the value carries nothing. */
const PAINTED = Object.freeze({}) as Painted;

/**
 * Submits a change at once, then waits: resolves once every page whose content it changed shows the result on its
 * canvas. Use it when the UI holds a preview of the change (an input, a dragged box) that must stay until then;
 * `useSubmitChange` resolves as soon as the session has taken the change.
 */
export function useSubmitChangeAndWaitForPaint(): SubmitChange<Painted> {
  const session = useDocumentSession();
  const paintTracker = usePagePaintTracker();

  return useCallback(
    async <TPayload,>(kind: ChangeKind<TPayload>, payload: TPayload): Promise<Painted> => {
      const before = session.getSnapshot();

      // A refused change rejects, so feature models skip their host event (see `SubmitChange`);
      // the session the editor gets has already reported it.
      await session.submitChange(kind, payload);

      const after = session.getSnapshot();
      const waitList = after.pageIdList.flatMap((pageId) => {
        const contentRevision = after.pageById[pageId]?.contentRevision ?? 0;

        return contentRevision === before.pageById[pageId]?.contentRevision
          ? []
          : [paintTracker.waitForPaint(pageId, contentRevision)];
      });

      if (waitList.length === 0) return PAINTED;

      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<void>((resolve) => {
        timeoutId = setTimeout(resolve, PAINT_WAIT_LIMIT_MS);
      });

      await Promise.race([Promise.all(waitList), timeout]);
      clearTimeout(timeoutId);

      return PAINTED;
    },
    [session, paintTracker],
  );
}
