import { inkAppearance, inkBounds, inkPathData } from "@editor/geometry/ink-path";
import { isClosedShape, shapeBounds, shapePathData } from "@editor/geometry/shape-path";
import type { PaintCommand, Rgb } from "@editor/engine-contract/document-writer";
import type { MarkObject, MarkType, ObjectBounds, PageObjectOfType } from "./primitive";

/** How a highlight shows through: the text under it stays readable. */
const HIGHLIGHT_OPACITY = 0.45;

/** How the core measures and exports one mark type. Methods, not function properties: a rule for one type then also fits `MarkRule<MarkObject>`. */
interface MarkRule<M extends MarkObject> {
  bounds(mark: M): ObjectBounds;
  /** What the writer paints for the mark on export, so the file shows it as the editor does. */
  paint(mark: M): PaintCommand[];
}

/** A CSS colour as the editor stores it: `#rrggbb` or `rgb(…)`. Anything else paints yellow, so it is never lost. */
export function toRgb(cssColor: string): Rgb {
  const normalized = cssColor.trim();
  const hexMatch = /^#([0-9a-f]{6})$/i.exec(normalized);

  if (hexMatch !== null && hexMatch[1] !== undefined) {
    const value = parseInt(hexMatch[1], 16);

    return { r: ((value >> 16) & 0xff) / 255, g: ((value >> 8) & 0xff) / 255, b: (value & 0xff) / 255 };
  }

  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(normalized);

  if (rgbMatch !== null && rgbMatch[1] !== undefined && rgbMatch[2] !== undefined && rgbMatch[3] !== undefined) {
    return { r: Number(rgbMatch[1]) / 255, g: Number(rgbMatch[2]) / 255, b: Number(rgbMatch[3]) / 255 };
  }

  return { r: 1, g: 1, b: 0 };
}

/** One rule per mark type: a new type without one fails to compile. Nothing outside the core knows mark types. */
const MARK_RULE_BY_TYPE: { readonly [T in MarkType]: MarkRule<PageObjectOfType<T>> } = {
  highlight: {
    bounds: (highlight) => ({ width: highlight.width, height: highlight.height }),
    paint: (highlight) => [
      {
        kind: "fill-rect",
        x: highlight.position.x,
        y: highlight.position.y,
        width: highlight.width,
        height: highlight.height,
        color: toRgb(highlight.color),
        opacity: HIGHLIGHT_OPACITY,
      },
    ],
  },
  // The same path as on screen, round caps, the fill only inside a closed shape.
  shape: {
    bounds: (shape) => shapeBounds(shape),
    paint: (shape) => [
      {
        kind: "path",
        pathData: shapePathData(shape, shape.position),
        stroke: { color: toRgb(shape.strokeColor), width: shape.strokeWidth, opacity: 1, lineCap: "round", lineJoin: "miter" },
        fill: shape.fillColor !== null && isClosedShape(shape.shapeKind) ? toRgb(shape.fillColor) : null,
        blendMode: "normal",
      },
    ],
  },
  // The same smoothed path as on screen, round caps and joins, the brush's look.
  ink: {
    bounds: (ink) => inkBounds(ink.pointList),
    paint: (ink) => {
      const { strokeWidth, opacity, blendMode } = inkAppearance(ink.brush, ink.width, ink.opacity);

      return [
        {
          kind: "path",
          pathData: inkPathData(ink.pointList, ink.position),
          stroke: { color: toRgb(ink.color), width: strokeWidth, opacity, lineCap: "round", lineJoin: "round" },
          fill: null,
          blendMode,
        },
      ];
    },
  },
};

function ruleOf(mark: MarkObject): MarkRule<MarkObject> {
  return MARK_RULE_BY_TYPE[mark.type];
}

export function markBounds(mark: MarkObject): ObjectBounds {
  return ruleOf(mark).bounds(mark);
}

export function markPaint(mark: MarkObject): PaintCommand[] {
  return ruleOf(mark).paint(mark);
}
