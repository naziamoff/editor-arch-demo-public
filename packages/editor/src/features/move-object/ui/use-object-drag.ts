import { useRef, useState, type MouseEvent } from "react";
import type { Point } from "@editor/document/model/primitive";
import { useSubmitChangeAndWaitForPaint } from "@/entities/document/ui/use-submit-change-and-wait-for-paint";
import { useScale } from "@/entities/viewport/ui/use-scale";
import type { ObjectInteraction, ObjectInteractionOptions } from "@/shared/config/feature-definition";
import { moveObjectChange } from "../model/move-object-change";

const DRAG_THRESHOLD_PX = 4;

export function useObjectDrag(options: ObjectInteractionOptions): ObjectInteraction {
  const { pageId, objectId, position, onSelect, onClick } = options;
  const submitChangeAndWaitForPaint = useSubmitChangeAndWaitForPaint();
  const scale = useScale();
  // Where the object is shown while dragging, and after the drop until the canvas paints the move.
  const [displayPosition, setDisplayPosition] = useState<Point | null>(null);
  const displayPositionRef = useRef<Point | null>(null);
  const draggedRef = useRef(false);

  const showAt = (nextPosition: Point | null) => {
    displayPositionRef.current = nextPosition;
    setDisplayPosition(nextPosition);
  };

  const onMouseDown = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    onSelect?.();

    const startClientX = event.clientX;
    const startClientY = event.clientY;
    // A previous move may still be saving: continue from where the object is shown, not from the stale snapshot.
    const startPosition = displayPositionRef.current ?? position;

    draggedRef.current = false;

    const positionAt = (clientX: number, clientY: number): Point => ({
      x: Math.round(startPosition.x + (clientX - startClientX) / scale),
      y: Math.round(startPosition.y + (clientY - startClientY) / scale),
    });

    const handleMove = (moveEvent: globalThis.MouseEvent) => {
      const screenDx = moveEvent.clientX - startClientX;
      const screenDy = moveEvent.clientY - startClientY;

      if (!draggedRef.current && Math.hypot(screenDx, screenDy) > DRAG_THRESHOLD_PX) {
        draggedRef.current = true;
      }

      if (draggedRef.current) {
        showAt(positionAt(moveEvent.clientX, moveEvent.clientY));
      }
    };

    const handleUp = (upEvent: globalThis.MouseEvent) => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);

      if (!draggedRef.current) {
        onClick?.();

        return;
      }

      const dropPosition = positionAt(upEvent.clientX, upEvent.clientY);

      showAt(dropPosition);

      const release = () => {
        // Only let go if no newer drag has taken over the display position meanwhile.
        if (displayPositionRef.current === dropPosition) showAt(null);
      };

      submitChangeAndWaitForPaint(moveObjectChange, { pageId, objectId, position: dropPosition }).then(release, release);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const transform = displayPosition === null
    ? undefined
    : `translate(${displayPosition.x - position.x}px, ${displayPosition.y - position.y}px)`;

  return { onMouseDown, transform };
}
