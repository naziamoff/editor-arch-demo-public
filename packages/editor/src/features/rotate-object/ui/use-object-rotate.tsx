import { useRef, useState, type MouseEvent } from "react";
import { useSubmitChangeAndWaitForPaint } from "@/entities/document/ui/use-submit-change-and-wait-for-paint";
import { useObjectBounds } from "@/entities/document/ui/use-object-bounds";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { rotatePageObject, rotationOf } from "@/entities/page-object/model/page-object-rotation";
import { pageObjectTypeOf } from "@/entities/page-object/ui/page-object-type-registry";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import type { ObjectInteraction, ObjectInteractionOptions } from "@/shared/config/feature-definition";
import { pointerAngle, rotationAt } from "../model/rotation-angle";
import { rotateObject } from "../model/rotate-object";
import { RotateHandle } from "./RotateHandle";

/**
 * A handle above the selected object's frame. Dragging it round the centre previews the turn, and the drop is one
 * `rotate-mark-object`; Shift snaps to 15°. Objects the registry does not turn (text, highlights) get no handle.
 */
export function useObjectRotate({ pageId, pageObject, isSelected }: ObjectInteractionOptions): ObjectInteraction {
  const submitChangeAndWaitForPaint = useSubmitChangeAndWaitForPaint();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const pageIndex = usePageIndex(pageId);
  const scale = useScale();
  const bounds = useObjectBounds(pageId, pageObject.id);
  // The turn shown while the handle is dragged, and after the drop until the core has it.
  const [displayRotation, setDisplayRotation] = useState<number | null>(null);
  const displayRotationRef = useRef<number | null>(null);
  // Tells a held turn from a newer one that happens to have the same angle.
  const dropIdRef = useRef(0);
  const { rotatable } = pageObjectTypeOf(pageObject);

  if (!rotatable || bounds === null) return {};

  const showRotation = (rotation: number | null) => {
    displayRotationRef.current = rotation;
    setDisplayRotation(rotation);
  };

  const onHandleMouseDown = (event: MouseEvent, frame: HTMLElement) => {
    // The handle is not the object: no drag to move it, no click through to the page.
    event.stopPropagation();
    event.preventDefault();

    // A turned box's on-screen bounds stay centred on its centre.
    const frameRect = frame.getBoundingClientRect();
    const center = { x: frameRect.left + frameRect.width / 2, y: frameRect.top + frameRect.height / 2 };
    const startRotation = displayRotationRef.current ?? rotationOf(pageObject);
    const startAngle = pointerAngle(center, { x: event.clientX, y: event.clientY });
    let moved = false;

    dropIdRef.current += 1;

    const rotationFor = (moveEvent: globalThis.MouseEvent) =>
      rotationAt(startRotation, startAngle, pointerAngle(center, { x: moveEvent.clientX, y: moveEvent.clientY }), moveEvent.shiftKey);

    const handleMove = (moveEvent: globalThis.MouseEvent) => {
      moved = true;
      showRotation(rotationFor(moveEvent));
    };

    const handleUp = (upEvent: globalThis.MouseEvent) => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);

      const rotation = rotationFor(upEvent);

      // A click on the handle changes nothing; a turn still held from an earlier drop is let go by that drop.
      if (!moved || rotation === startRotation) return;

      const dropId = dropIdRef.current;

      showRotation(rotation);

      const release = () => {
        // Only let go if no newer drag has taken over the turn meanwhile.
        if (dropIdRef.current === dropId) showRotation(null);
      };

      rotateObject({ submitChange: submitChangeAndWaitForPaint, notifyHostAboutEvent }, { pageId, objectId: pageObject.id, rotation }, pageIndex).then(release, release);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  return {
    preview: displayRotation === null
      ? undefined
      : {
          pageObject: rotatePageObject(pageObject, displayRotation),
          frame: { position: pageObject.position, width: bounds.width, height: bounds.height },
        },
    overlay: isSelected ? <RotateHandle scale={scale} onMouseDown={onHandleMouseDown} /> : undefined,
  };
}
