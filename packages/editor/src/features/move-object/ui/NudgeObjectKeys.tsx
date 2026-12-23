import { useEffect, useRef } from "react";
import { useCommitChange } from "@/entities/document/ui/use-commit-change";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { ObjectBarItemProps } from "@/shared/config/feature-definition";
import { moveObjectChange } from "../model/move-object-change";
import { nudgeOffset } from "../model/nudge-offset";

/**
 * The arrow keys move the selected object a page unit at a time, ten with Shift; each press is one undo step. Draws
 * nothing: it sits in the object's bar only to listen while the object is selected.
 */
export function NudgeObjectKeys({ pageId, pageObject }: ObjectBarItemProps) {
  const commitChange = useCommitChange();
  const readSnapshot = useReadDocumentSnapshot();
  const fireAndForget = useFireAndForget();
  // A held key repeats faster than the core saves: each move waits for the one before and starts from where it left the object.
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const objectId = pageObject.id;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const offset = nudgeOffset({
        key: event.key,
        isShiftPressed: event.shiftKey,
        isOtherModifierPressed: event.metaKey || event.ctrlKey || event.altKey,
        targetTagName: event.target instanceof HTMLElement ? event.target.tagName : null,
      });

      if (offset === null) return;

      // The arrows would scroll the page otherwise.
      event.preventDefault();

      const move = async () => {
        const current = readSnapshot().pageById[pageId]?.objectList.find((candidate) => candidate.id === objectId);

        if (current === undefined) return;

        const position = { x: current.position.x + offset.x, y: current.position.y + offset.y };

        await commitChange(moveObjectChange, { pageId, objectId, position });
      };
      const next = queueRef.current.then(move);

      queueRef.current = next.catch(() => undefined);
      fireAndForget(() => next);
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [commitChange, readSnapshot, fireAndForget, pageId, objectId]);

  return null;
}
