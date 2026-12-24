import { useRef, useState, type MouseEvent } from "react";
import type { Point } from "@editor/document/model/primitive";
import { useCommitChange } from "@/entities/document/ui/use-commit-change";
import { usePageTurn } from "@/entities/document/ui/use-page-turn";
import { useScale } from "@/entities/viewport/ui/use-scale";
import type { ObjectInteraction, ObjectInteractionOptions } from "@/shared/config/feature-definition";
import { pageVectorOf } from "@/shared/lib/page-turn";
import { moveObjectChange } from "../model/move-object-change";

const DRAG_THRESHOLD_PX = 4;

export function useObjectDrag(options: ObjectInteractionOptions): ObjectInteraction {
  const { pageId, objectId, position, onSelect, onClick } = options;
  const commitChange = useCommitChange();
  const scale = useScale();
  const turn = usePageTurn(pageId);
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

    // The pointer's move on the screen, as a move on the page: on a turned page the two axes differ.
    const positionAt = (clientX: number, clientY: number): Point => {
      const move = pageVectorOf({ x: (clientX - startClientX) / scale, y: (clientY - startClientY) / scale }, turn);

      return { x: Math.round(startPosition.x + move.x), y: Math.round(startPosition.y + move.y) };
    };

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

      commitChange(moveObjectChange, { pageId, objectId, position: dropPosition }).then(release, release);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const transform = displayPosition === null
    ? undefined
    : `translate(${displayPosition.x - position.x}px, ${displayPosition.y - position.y}px)`;

  return { onMouseDown, transform };
}
