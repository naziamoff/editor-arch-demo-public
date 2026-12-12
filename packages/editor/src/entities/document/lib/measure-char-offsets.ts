/**
 * Where each caret position falls inside a text run: offsets[i] is the x of the gap before character i,
 * from 0 to the run's width. The engine knows a run's real width but not its glyph advances yet, so
 * this measures the text in the PDF's font family and scales it to that width. When the engine reports
 * glyph positions, this is the one place to switch over.
 */
export type MeasureCharOffsets = (text: string, width: number) => number[];

const FONT = "100px Helvetica, Arial, sans-serif";
const offsetListByKey = new Map<string, number[]>();
let context: CanvasRenderingContext2D | null | undefined;

function evenOffsets(text: string, width: number): number[] {
  return Array.from({ length: text.length + 1 }, (_, index) => (width * index) / Math.max(1, text.length));
}

export const measureCharOffsets: MeasureCharOffsets = (text, width) => {
  const key = `${width}|${text}`;
  const cached = offsetListByKey.get(key);

  if (cached !== undefined) {
    return cached;
  }

  context ??= typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");

  let offsetList: number[];

  if (context === null) {
    offsetList = evenOffsets(text, width);
  } else {
    const measureContext = context;

    measureContext.font = FONT;

    const fullWidth = measureContext.measureText(text).width;

    offsetList = fullWidth === 0
      ? evenOffsets(text, width)
      : Array.from(
          { length: text.length + 1 },
          (_, index) => (measureContext.measureText(text.slice(0, index)).width * width) / fullWidth,
        );
  }

  offsetListByKey.set(key, offsetList);

  return offsetList;
};
