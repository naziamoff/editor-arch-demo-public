import type { Point } from "@editor/document/model/primitive";

/** Directions on the pixel-corner grid, y down: 0 → +x, 1 → +y, 2 → −x, 3 → −y. Turning right adds 1. */
const STEP_X = [1, 0, -1, 0];
const STEP_Y = [0, 1, 0, -1];

/**
 * The edges of the ink in a bitmap, as closed polygons on the pixel-corner grid. Every edge between an ink pixel and a
 * blank one is walked with the ink on its right, so an outer edge runs clockwise on screen and the edge of a hole
 * anticlockwise: a non-zero fill of all of them keeps the holes of "o" and "a" open. Where two ink pixels touch only
 * at a corner the walk turns right, so they stay apart.
 *
 * `mask` holds one byte per pixel, row by row; anything but 0 is ink. Polygons keep only their corners.
 */
export function traceOutlineList(mask: Uint8Array, width: number, height: number): Point[][] {
  const isInk = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] !== 0;
  const stride = width + 1;
  // One flag per corner and direction: 1 an edge leaves the corner that way, 2 it was walked already.
  const edgeState = new Uint8Array(stride * (height + 1) * 4);
  const mark = (x: number, y: number, direction: number) => {
    edgeState[(y * stride + x) * 4 + direction] = 1;
  };

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isInk(x, y)) continue;
      if (!isInk(x, y - 1)) mark(x, y, 0);
      if (!isInk(x + 1, y)) mark(x + 1, y, 1);
      if (!isInk(x, y + 1)) mark(x + 1, y + 1, 2);
      if (!isInk(x - 1, y)) mark(x, y + 1, 3);
    }
  }

  const outlineList: Point[][] = [];

  for (let start = 0; start < edgeState.length; start += 1) {
    if (edgeState[start] !== 1) continue;

    const outline: Point[] = [];
    let corner = Math.floor(start / 4);
    let direction = start % 4;

    while (edgeState[corner * 4 + direction] === 1) {
      edgeState[corner * 4 + direction] = 2;

      const x = corner % stride;
      const y = Math.floor(corner / stride);
      const next = (y + STEP_Y[direction]!) * stride + (x + STEP_X[direction]!);
      const turnList = [(direction + 1) % 4, direction, (direction + 3) % 4];
      const nextDirection = turnList.find((turn) => edgeState[next * 4 + turn] === 1);

      if (nextDirection === undefined) {
        // Back at the start: keep the corner where the walk turned into its first edge.
        if (direction !== start % 4) outline.push({ x: next % stride, y: Math.floor(next / stride) });
        break;
      }

      if (nextDirection !== direction) outline.push({ x: next % stride, y: Math.floor(next / stride) });

      corner = next;
      direction = nextDirection;
    }

    if (outline.length >= 3) outlineList.push(outline);
  }

  return outlineList;
}

/** Twice the signed area: positive for a polygon that runs clockwise on screen (y down). */
export function signedArea(outline: readonly Point[]): number {
  let area = 0;

  for (let index = 0; index < outline.length; index += 1) {
    const from = outline[index] as Point;
    const to = outline[(index + 1) % outline.length] as Point;

    area += from.x * to.y - to.x * from.y;
  }

  return area;
}

function distanceToLine(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);

  return length === 0 ? Math.hypot(point.x - from.x, point.y - from.y) : Math.abs(dy * point.x - dx * point.y + to.x * from.y - to.y * from.x) / length;
}

function simplifyChain(chain: readonly Point[], tolerance: number): Point[] {
  if (chain.length <= 2) return [...chain];

  const first = chain[0] as Point;
  const last = chain.at(-1) as Point;
  let farthestIndex = 0;
  let farthest = 0;

  for (let index = 1; index < chain.length - 1; index += 1) {
    const distance = distanceToLine(chain[index] as Point, first, last);

    if (distance > farthest) {
      farthest = distance;
      farthestIndex = index;
    }
  }

  if (farthest <= tolerance) return [first, last];

  const head = simplifyChain(chain.slice(0, farthestIndex + 1), tolerance);

  return [...head.slice(0, -1), ...simplifyChain(chain.slice(farthestIndex), tolerance)];
}

/**
 * Drops corners closer than `tolerance` to the line through their neighbours (Ramer–Douglas–Peucker on the closed
 * polygon, split at the corner farthest from the first): the pixel staircase becomes straight and slanted sides.
 */
export function simplifyOutline(outline: readonly Point[], tolerance: number): Point[] {
  const first = outline[0];

  if (first === undefined || outline.length <= 3) return [...outline];

  let farthestIndex = 0;
  let farthest = 0;

  outline.forEach((point, index) => {
    const distance = Math.hypot(point.x - first.x, point.y - first.y);

    if (distance > farthest) {
      farthest = distance;
      farthestIndex = index;
    }
  });

  const there = simplifyChain(outline.slice(0, farthestIndex + 1), tolerance);
  const back = simplifyChain([...outline.slice(farthestIndex), first], tolerance);

  return [...there.slice(0, -1), ...back.slice(0, -1)];
}

/** Traced, simplified, and without specks: outlines (or holes) smaller than `minArea` square pixels are left out. */
export function traceInk(mask: Uint8Array, width: number, height: number, { tolerance, minArea }: { tolerance: number; minArea: number }): Point[][] {
  return traceOutlineList(mask, width, height)
    .filter((outline) => Math.abs(signedArea(outline)) / 2 >= minArea)
    .map((outline) => simplifyOutline(outline, tolerance))
    .filter((outline) => outline.length >= 3);
}
