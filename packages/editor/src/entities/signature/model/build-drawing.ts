import type { Point, SignatureDrawing, SignatureStroke } from "@editor/document/model/primitive";

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function boxOf(pointList: readonly Point[], grow: number, box: Box): Box {
  return pointList.reduce(
    (next, { x, y }) => ({
      minX: Math.min(next.minX, x - grow),
      minY: Math.min(next.minY, y - grow),
      maxX: Math.max(next.maxX, x + grow),
      maxY: Math.max(next.maxY, y + grow),
    }),
    box,
  );
}

const EMPTY_BOX: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };

/**
 * A drawing from the lines drawn on the pad, cropped to its ink: half a line's width past its points counts as ink.
 * Null when nothing was drawn.
 */
export function drawingFromStrokes(strokeList: readonly SignatureStroke[], color: string): SignatureDrawing | null {
  const drawnList = strokeList.filter((stroke) => stroke.pointList.length > 0);
  const box = drawnList.reduce((next, stroke) => boxOf(stroke.pointList, stroke.width / 2, next), EMPTY_BOX);

  if (drawnList.length === 0 || !Number.isFinite(box.minX)) return null;

  const shift = ({ x, y }: Point) => ({ x: round(x - box.minX), y: round(y - box.minY) });

  return {
    width: round(box.maxX - box.minX),
    height: round(box.maxY - box.minY),
    color,
    strokeList: drawnList.map((stroke) => ({ pointList: stroke.pointList.map(shift), width: stroke.width })),
    outlineList: [],
  };
}

/**
 * A drawing from outlines traced off a bitmap, cropped to them. `pixelRatio` is how many bitmap pixels make one unit
 * of the drawing: typed text is drawn at 2× for a finer trace and comes back at its on-screen size. Null when there
 * is no ink.
 */
export function drawingFromOutlines(outlineList: readonly (readonly Point[])[], color: string, pixelRatio = 1): SignatureDrawing | null {
  const box = outlineList.reduce((next, outline) => boxOf(outline, 0, next), EMPTY_BOX);

  if (outlineList.length === 0 || !Number.isFinite(box.minX)) return null;

  const shift = ({ x, y }: Point) => ({ x: round((x - box.minX) / pixelRatio), y: round((y - box.minY) / pixelRatio) });

  return {
    width: round((box.maxX - box.minX) / pixelRatio),
    height: round((box.maxY - box.minY) / pixelRatio),
    color,
    strokeList: [],
    outlineList: outlineList.map((outline) => outline.map(shift)),
  };
}

/** The box a drawing takes on the page at a given height, its proportions kept. */
export function placedSize(drawing: { width: number; height: number }, height: number): { width: number; height: number } {
  const ratio = drawing.height > 0 ? drawing.width / drawing.height : 1;

  return { width: round(height * ratio), height };
}
