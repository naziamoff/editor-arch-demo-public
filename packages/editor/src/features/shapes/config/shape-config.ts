import type { ShapeKind, ShapeStyle } from "@editor/document/model/primitive";

export const SHAPE_KIND_LIST: ShapeKind[] = ["rect", "ellipse", "line", "arrow"];

export interface ShapeSettings extends ShapeStyle {
  shapeKind: ShapeKind;
}

/** No fill by default, so a box drawn around text never hides it. */
export const DEFAULT_SHAPE_SETTINGS: ShapeSettings = {
  shapeKind: "rect",
  strokeColor: "#e5484d",
  fillColor: null,
  strokeWidth: 2,
  cornerRadius: 4,
};

export const STROKE_WIDTH_PRESET_LIST = [1, 2, 3, 4, 6, 8];
export const STROKE_WIDTH_RANGE = { min: 0.5, max: 24 };
export const CORNER_RADIUS_PRESET_LIST = [0, 2, 4, 8, 12, 16, 24];
export const CORNER_RADIUS_RANGE = { min: 0, max: 200 };

/** What a click without a drag adds, in page units: a box, or a line rising to the right. */
export const CLICK_SHAPE_SIZE = { width: 105, height: 68 };
export const CLICK_LINE_SIZE = { width: 105, height: 45 };
