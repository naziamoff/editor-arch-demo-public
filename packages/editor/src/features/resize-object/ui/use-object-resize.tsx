import { useRef, useState, type MouseEvent } from "react";
import type { ObjectFrame } from "@editor/document/model/primitive";
import { useCommitChange } from "@/entities/document/ui/use-commit-change";
import { useObjectBounds } from "@/entities/document/ui/use-object-bounds";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { usePageTurn } from "@/entities/document/ui/use-page-turn";
import { rotationOf } from "@/entities/page-object/model/page-object-rotation";
import { resizePageObject } from "@/entities/page-object/model/resize-page-object";
import { pageObjectTypeOf } from "@/entities/page-object/ui/page-object-type-registry";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import type { ObjectInteraction, ObjectInteractionOptions } from "@/shared/config/feature-definition";
import { pageVectorOf } from "@/shared/lib/page-turn";
import { handleListFor, resizeTurnedFrame, type ResizeHandle } from "../model/resize-frame";
import { resizeObject } from "../model/resize-object";
import { ResizeHandles } from "./ResizeHandles";

function isSameFrame(a: ObjectFrame, b: ObjectFrame): boolean {
  return a.position.x === b.position.x && a.position.y === b.position.y && a.width === b.width && a.height === b.height;
}

/**
 * Handles on the selected object's frame. Dragging one previews the object in its new box, and the drop is one
 * `resize-mark-object`. Objects the registry does not resize (text) get no handles.
 */
export function useObjectResize({ pageId, pageObject, isSelected }: ObjectInteractionOptions): ObjectInteraction {
  const commitChange = useCommitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const pageIndex = usePageIndex(pageId);
  const scale = useScale();
  const turn = usePageTurn(pageId);
  const bounds = useObjectBounds(pageId, pageObject.id);
  // The box the object is shown in while a handle is dragged, and after the drop until the core has the new one.
  const [displayFrame, setDisplayFrame] = useState<ObjectFrame | null>(null);
  const displayFrameRef = useRef<ObjectFrame | null>(null);
  const resizeMode = pageObjectTypeOf(pageObject).resizeMode;

  if (resizeMode === null || bounds === null) return {};

  const showFrame = (frame: ObjectFrame | null) => {
    displayFrameRef.current = frame;
    setDisplayFrame(frame);
  };

  const storedFrame: ObjectFrame = { position: pageObject.position, width: bounds.width, height: bounds.height };

  const onHandleMouseDown = (handle: ResizeHandle, event: MouseEvent) => {
    // The handle is not the object: no drag to move it, no click through to the page.
    event.stopPropagation();
    event.preventDefault();

    const startClientX = event.clientX;
    const startClientY = event.clientY;
    // A previous resize may still be saving: go on from the box shown, not from the stale snapshot.
    const startFrame = displayFrameRef.current ?? storedFrame;

    const rotation = rotationOf(pageObject);

    const frameAt = (moveEvent: globalThis.MouseEvent): ObjectFrame =>
      resizeTurnedFrame(
        startFrame,
        handle,
        pageVectorOf({ x: (moveEvent.clientX - startClientX) / scale, y: (moveEvent.clientY - startClientY) / scale }, turn),
        resizeMode === "keep-ratio" || moveEvent.shiftKey,
        rotation,
      );

    const handleMove = (moveEvent: globalThis.MouseEvent) => showFrame(frameAt(moveEvent));

    const handleUp = (upEvent: globalThis.MouseEvent) => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);

      const dropFrame = frameAt(upEvent);

      // A click on a handle changes nothing; a box still held from an earlier drop is let go by that drop.
      if (isSameFrame(dropFrame, startFrame)) return;

      showFrame(dropFrame);

      const release = () => {
        // Only let go if no newer drag has taken over the box meanwhile.
        if (displayFrameRef.current === dropFrame) showFrame(null);
      };

      resizeObject({ commitChange, notifyHostAboutEvent }, { pageId, objectId: pageObject.id, frame: dropFrame }, pageIndex).then(release, release);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const shownFrame = displayFrame ?? storedFrame;

  return {
    preview: displayFrame === null ? undefined : { pageObject: resizePageObject(pageObject, displayFrame), frame: displayFrame },
    overlay: isSelected
      ? <ResizeHandles handleList={handleListFor({ width: shownFrame.width * scale, height: shownFrame.height * scale }, resizeMode === "keep-ratio")} scale={scale} isSideways={turn === 90 || turn === 270} onHandleMouseDown={onHandleMouseDown} />
      : undefined,
  };
}
