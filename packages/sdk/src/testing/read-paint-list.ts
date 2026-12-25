import { PDFDict, PDFName, PDFNumber, type PDFPage } from "pdf-lib";
import { readPageContent } from "@editor/engine-pdflib/content-stream-io";

type Matrix = [number, number, number, number, number, number];

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One filled or stroked path the page paints, as a viewer sees it. */
export interface PaintedPath {
  /** The box its points span, in view space: from the page's top-left corner, y growing down. */
  bounds: Box;
  /** `#rrggbb` of the fill, or null when the path is only stroked. */
  fill: string | null;
  /** `#rrggbb` of the stroke, or null when the path is only filled. */
  stroke: string | null;
  strokeWidth: number;
  /** The fill's alpha for a filled path, the stroke's for a stroked one. */
  opacity: number;
  blendMode: string;
}

function concatenate([a, b, c, d, e, f]: Matrix, [u, v, w, z, x, y]: Matrix): Matrix {
  return [a * u + c * v, b * u + d * v, a * w + c * z, b * w + d * z, a * x + c * y + e, b * x + d * y + f];
}

function toHex(component: number[]): string {
  return `#${component.map((value) => Math.round(value * 255).toString(16).padStart(2, "0")).join("")}`;
}

interface GraphicsState {
  matrix: Matrix;
  fill: number[];
  stroke: number[];
  strokeWidth: number;
  fillOpacity: number;
  strokeOpacity: number;
  blendMode: string;
}

/**
 * Every path the page fills or strokes, in the order it paints them. Reads the operators the writer emits, one to a
 * line, and follows `q`/`Q` and `cm`, so a turned mark is found where it shows. A path's bounds are taken from the
 * ends of its segments, which is exact for lines and for curves that end at their extremes.
 */
export function readPaintList(page: PDFPage): PaintedPath[] {
  const pageHeight = page.getHeight();
  const content = new TextDecoder("latin1").decode(readPageContent(page));
  const stateStack: GraphicsState[] = [];
  let state: GraphicsState = { matrix: [1, 0, 0, 1, 0, 0], fill: [0], stroke: [0], strokeWidth: 1, fillOpacity: 1, strokeOpacity: 1, blendMode: "Normal" };
  let pointList: { x: number; y: number }[] = [];
  const paintList: PaintedPath[] = [];

  const addPoint = (x: number, y: number) => {
    const [a, b, c, d, e, f] = state.matrix;

    pointList.push({ x: a * x + c * y + e, y: b * x + d * y + f });
  };

  for (const line of content.split(/\r?\n/)) {
    const tokenList = line.trim().split(/\s+/);
    const op = tokenList.pop();
    const args = tokenList.map(Number);

    if (op === "q") stateStack.push({ ...state });
    if (op === "Q") state = stateStack.pop() ?? state;
    if (op === "cm") state = { ...state, matrix: concatenate(state.matrix, args as Matrix) };
    if (op === "rg") state = { ...state, fill: args };
    if (op === "RG") state = { ...state, stroke: args };
    if (op === "w") state = { ...state, strokeWidth: args[0] ?? 0 };
    if (op === "gs") {
      const graphicsState = page.node.Resources()?.lookup(PDFName.of("ExtGState"), PDFDict)?.lookup(PDFName.of(tokenList[0]?.slice(1) ?? ""), PDFDict);

      state = {
        ...state,
        fillOpacity: graphicsState?.lookupMaybe(PDFName.of("ca"), PDFNumber)?.asNumber() ?? state.fillOpacity,
        strokeOpacity: graphicsState?.lookupMaybe(PDFName.of("CA"), PDFNumber)?.asNumber() ?? state.strokeOpacity,
        blendMode: graphicsState?.lookupMaybe(PDFName.of("BM"), PDFName)?.decodeText() ?? state.blendMode,
      };
    }
    if (op === "m" || op === "l" || op === "c") addPoint(args.at(-2) ?? 0, args.at(-1) ?? 0);
    if (op === "re") {
      const [x = 0, y = 0, width = 0, height = 0] = args;

      addPoint(x, y);
      addPoint(x + width, y + height);
    }
    if (op === "f" || op === "S" || op === "B") {
      const xList = pointList.map(({ x }) => x);
      const yList = pointList.map(({ y }) => y);
      const left = Math.min(...xList);
      const bottom = Math.min(...yList);
      const height = Math.max(...yList) - bottom;
      const filled = op !== "S";

      paintList.push({
        bounds: { x: left, y: pageHeight - bottom - height, width: Math.max(...xList) - left, height },
        fill: filled ? toHex(state.fill) : null,
        stroke: op === "f" ? null : toHex(state.stroke),
        strokeWidth: state.strokeWidth,
        opacity: filled ? state.fillOpacity : state.strokeOpacity,
        blendMode: state.blendMode,
      });
      pointList = [];
    }
    if (op === "n") pointList = [];
  }

  return paintList;
}

/** The box all the given paths span together, in view space. */
export function boundsOf(paintList: readonly PaintedPath[]): Box {
  const left = Math.min(...paintList.map(({ bounds }) => bounds.x));
  const top = Math.min(...paintList.map(({ bounds }) => bounds.y));

  return {
    x: left,
    y: top,
    width: Math.max(...paintList.map(({ bounds }) => bounds.x + bounds.width)) - left,
    height: Math.max(...paintList.map(({ bounds }) => bounds.y + bounds.height)) - top,
  };
}
