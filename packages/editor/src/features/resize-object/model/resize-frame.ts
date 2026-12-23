import type { ObjectFrame, Point } from "@editor/document/model/primitive";
import { boxCenter, rotatePoint } from "@editor/geometry/rotation";

/** A handle on the selection frame, by compass point: corners move two sides, edges one. */
export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

const CORNER_LIST: readonly ResizeHandle[] = ["nw", "ne", "se", "sw"];
const HANDLE_LIST: readonly ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

/**
 * A side shorter than this on screen, in pixels, has no room for a handle in its middle between the corner ones:
 * a narrow frame loses the top and bottom handles, a low one the side ones. A checkbox keeps only its corners.
 */
export const SMALL_SIDE_PX = 18;

/** No side shrinks below this, in page units, unless it was shorter already. */
export const MIN_SIDE = 4;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** -1 for the side the handle moves at the start of the axis (left, top), 1 at its end, 0 when it leaves the axis alone. */
function directionOf(handle: ResizeHandle): { dx: -1 | 0 | 1; dy: -1 | 0 | 1 } {
  return {
    dx: handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0,
    dy: handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0,
  };
}

/**
 * The handles a frame shows, by its size on screen in pixels. Keeping proportions leaves only the corners, and a
 * short side has no middle handle (see `SMALL_SIDE_PX`). A side with no length (a level line) has nothing to
 * stretch, so the handles that would move it are left out.
 */
export function handleListFor(screenSize: Pick<ObjectFrame, "width" | "height">, keepRatio: boolean): ResizeHandle[] {
  const hasWidth = screenSize.width > 0;
  const hasHeight = screenSize.height > 0;

  if (!hasWidth && !hasHeight) return [];
  if (!hasHeight) return ["w", "e"];
  if (!hasWidth) return ["n", "s"];

  if (keepRatio) return [...CORNER_LIST];

  const isNarrow = screenSize.width < SMALL_SIDE_PX;
  const isLow = screenSize.height < SMALL_SIDE_PX;

  return HANDLE_LIST.filter((handle) => !(isNarrow && (handle === "n" || handle === "s")) && !(isLow && (handle === "e" || handle === "w")));
}

/**
 * The frame after a handle was dragged by `delta` page units. The opposite side or corner stays put and a side never
 * passes it. With `keepRatio` a corner scales both sides alike, and an edge scales the other side about the centre.
 */
export function resizeFrame(start: ObjectFrame, handle: ResizeHandle, delta: Point, keepRatio: boolean): ObjectFrame {
  const { dx, dy } = directionOf(handle);
  const minWidth = Math.min(start.width, MIN_SIDE);
  const minHeight = Math.min(start.height, MIN_SIDE);
  const canWidth = start.width > 0;
  const canHeight = start.height > 0;

  let width = dx === 0 || !canWidth ? start.width : Math.max(minWidth, start.width + dx * delta.x);
  let height = dy === 0 || !canHeight ? start.height : Math.max(minHeight, start.height + dy * delta.y);

  if (keepRatio && canWidth && canHeight) {
    const minScale = Math.max(minWidth / start.width, minHeight / start.height);
    const scale = Math.max(
      minScale,
      dx !== 0 && dy !== 0
        ? Math.max(width / start.width, height / start.height)
        : dx !== 0
          ? width / start.width
          : height / start.height,
    );

    width = start.width * scale;
    height = start.height * scale;
  }

  // The fixed side: the opposite one, or the centre when the axis only follows the other one.
  const x = dx === 1 ? start.position.x : dx === -1 ? start.position.x + start.width - width : start.position.x + (start.width - width) / 2;
  const y = dy === 1 ? start.position.y : dy === -1 ? start.position.y + start.height - height : start.position.y + (start.height - height) / 2;

  return { position: { x: round(x), y: round(y) }, width: round(width), height: round(height) };
}

/**
 * `resizeFrame` for an object turned `rotation` degrees about its centre. The pointer's shift is taken along the
 * object's own sides, and the frame is shifted so that the side or corner held still stays put on the page: a
 * resize moves the centre, and the turn is about the centre.
 */
export function resizeTurnedFrame(
  start: ObjectFrame,
  handle: ResizeHandle,
  delta: Point,
  keepRatio: boolean,
  rotation: number,
): ObjectFrame {
  if (rotation === 0) return resizeFrame(start, handle, delta, keepRatio);

  const origin = { x: 0, y: 0 };
  const frame = resizeFrame(start, handle, rotatePoint(delta, origin, -rotation), keepRatio);
  const startCenter = boxCenter(start.position, start);
  const nextCenter = boxCenter(frame.position, frame);
  const centerShift = { x: nextCenter.x - startCenter.x, y: nextCenter.y - startCenter.y };
  const turnedShift = rotatePoint(centerShift, origin, rotation);

  return {
    ...frame,
    position: {
      x: round(frame.position.x + turnedShift.x - centerShift.x),
      y: round(frame.position.y + turnedShift.y - centerShift.y),
    },
  };
}
