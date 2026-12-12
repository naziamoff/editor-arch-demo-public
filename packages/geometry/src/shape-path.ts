/**
 * How a shape looks, as SVG path data. The editor draws it on screen and the writer paints it into the PDF:
 * both take it from here, so the export matches what the user saw. Plain numbers in, strings out — no dependencies.
 */

export interface Point {
  x: number;
  y: number;
}

export type ShapeKind = "rect" | "ellipse" | "line" | "arrow";

export interface ShapePathInput {
  shapeKind: ShapeKind;
  /** The drag's ends relative to the shape's box: a box's corners, a line's start and end. */
  start: Point;
  end: Point;
  strokeWidth: number;
  cornerRadius: number;
}

/** Half the opening of an arrow's open chevron head, in radians. */
const ARROW_HEAD_HALF_ANGLE = 0.45;

/** The arrow head grows with the line so a thick arrow still reads as one. */
export function arrowHeadLength(strokeWidth: number): number {
  return 7.5 + strokeWidth * 2.2;
}

function fmt(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** Splits two page points into the box's top-left corner and both ends relative to it. */
export function placeShapeEnds(from: Point, to: Point): { position: Point; start: Point; end: Point } {
  const position = { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y) };

  return {
    position,
    start: { x: from.x - position.x, y: from.y - position.y },
    end: { x: to.x - position.x, y: to.y - position.y },
  };
}

export function shapeBounds({ start, end }: Pick<ShapePathInput, "start" | "end">): { width: number; height: number } {
  return { width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) };
}

function rectPath(x: number, y: number, width: number, height: number, cornerRadius: number): string {
  const r = Math.max(0, Math.min(cornerRadius, width / 2, height / 2));

  if (r < 0.1) {
    return `M${fmt(x)} ${fmt(y)}H${fmt(x + width)}V${fmt(y + height)}H${fmt(x)}Z`;
  }

  const arc = (toX: number, toY: number) => `A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(toX)} ${fmt(toY)}`;

  return [
    `M${fmt(x + r)} ${fmt(y)}`,
    `H${fmt(x + width - r)}`,
    arc(x + width, y + r),
    `V${fmt(y + height - r)}`,
    arc(x + width - r, y + height),
    `H${fmt(x + r)}`,
    arc(x, y + height - r),
    `V${fmt(y + r)}`,
    arc(x + r, y),
    "Z",
  ].join("");
}

function ellipsePath(x: number, y: number, width: number, height: number): string {
  const rx = Math.max(0.5, width / 2);
  const ry = Math.max(0.5, height / 2);
  const cx = x + width / 2;
  const cy = y + height / 2;
  const arc = (toX: number) => `A${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(toX)} ${fmt(cy)}`;

  return `M${fmt(cx - rx)} ${fmt(cy)}${arc(cx + rx)}${arc(cx - rx)}Z`;
}

function arrowHeadPath(from: Point, to: Point, strokeWidth: number): string {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const length = arrowHeadLength(strokeWidth);
  const wing = (side: number) => ({
    x: to.x - length * Math.cos(angle + side * ARROW_HEAD_HALF_ANGLE),
    y: to.y - length * Math.sin(angle + side * ARROW_HEAD_HALF_ANGLE),
  });
  const left = wing(-1);
  const right = wing(1);

  return `M${fmt(left.x)} ${fmt(left.y)}L${fmt(to.x)} ${fmt(to.y)}L${fmt(right.x)} ${fmt(right.y)}`;
}

/**
 * SVG path data of a shape, in page units with its box's top-left corner at `origin`.
 * The editor draws it in the shape's own box, the writer on the page; both paint it the same way.
 */
export function shapePathData(
  shape: ShapePathInput,
  origin: Point = { x: 0, y: 0 },
): string {
  const from = { x: origin.x + shape.start.x, y: origin.y + shape.start.y };
  const to = { x: origin.x + shape.end.x, y: origin.y + shape.end.y };
  const x = Math.min(from.x, to.x);
  const y = Math.min(from.y, to.y);
  const { width, height } = shapeBounds(shape);

  switch (shape.shapeKind) {
    case "rect":
      return rectPath(x, y, width, height, shape.cornerRadius);
    case "ellipse":
      return ellipsePath(x, y, width, height);
    case "line":
      return `M${fmt(from.x)} ${fmt(from.y)}L${fmt(to.x)} ${fmt(to.y)}`;
    case "arrow":
      return `M${fmt(from.x)} ${fmt(from.y)}L${fmt(to.x)} ${fmt(to.y)}${arrowHeadPath(from, to, shape.strokeWidth)}`;
  }
}

/** Line and arrow are drawn as a stroke only: a fill there would close the path into a sliver. */
export function isClosedShape(shapeKind: ShapeKind): boolean {
  return shapeKind === "rect" || shapeKind === "ellipse";
}
