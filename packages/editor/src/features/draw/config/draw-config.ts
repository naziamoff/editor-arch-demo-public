import type { InkBrush } from "@editor/document/model/primitive";

/** A brush paints a stroke; the eraser removes whole strokes. */
export type DrawMode = InkBrush | "eraser";

export const DRAW_MODE_LIST: DrawMode[] = ["pen", "marker", "highlighter", "eraser"];

export interface DrawSettings {
  mode: DrawMode;
  color: string;
  /** Thickness in page units, before the brush widens it. */
  width: number;
  /** 5–100 %. */
  opacity: number;
}

export const DEFAULT_DRAW_SETTINGS: DrawSettings = { mode: "pen", color: "#2f7bff", width: 3, opacity: 100 };

export const DRAW_COLOR_LIST = ["#1d1d21", "#2f7bff", "#e5484d", "#16a34a"];
export const WIDTH_PRESET_LIST = [1, 2, 3, 4, 6, 8, 12];
export const WIDTH_RANGE = { min: 0.5, max: 48 };
export const OPACITY_PRESET_LIST = [25, 50, 75, 100];
export const OPACITY_RANGE = { min: 5, max: 100 };

/** Points closer than this to the last kept one (in page units) add nothing but weight. */
export const MIN_POINT_DISTANCE = 0.9;

/** The eraser takes a stroke this close to the pointer (page units), or nearer than its own half width. */
export const ERASER_REACH = 6;
