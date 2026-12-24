import { PDFDict, PDFName, PDFNumber, type PDFPage } from "pdf-lib";
import { readPageContent } from "@editor/engine-pdflib/content-stream-io";

type Matrix = [number, number, number, number, number, number];

function concatenate([a, b, c, d, e, f]: Matrix, [u, v, w, z, x, y]: Matrix): Matrix {
  return [a * u + c * v, b * u + d * v, a * w + c * z, b * w + d * z, a * x + c * y + e, b * x + d * y + f];
}

// One path on a blank page. The ellipse's quarters end at its extrema and the ink
// curves are monotone, so segment endpoints give the exact bounds before stroking.
export function readPaintedPath(page: PDFPage) {
  const content = new TextDecoder().decode(readPageContent(page));
  let matrix: Matrix = [1, 0, 0, 1, 0, 0];
  let stroke: number[] = [];
  let fill: number[] = [];
  let width = 0;
  let opacity = 1;
  let blendMode = "Normal";
  const points: { x: number; y: number }[] = [];
  const segments: string[] = [];

  for (const line of content.trim().split(/\r?\n/)) {
    const tokens = line.trim().split(/\s+/);
    const op = tokens.pop();
    const args = tokens.map(Number);

    if (op === "gs") {
      // Resolve the state selected by the stream. /CA is stroke alpha, /ca is fill alpha.
      const states = page.node.Resources()?.lookup(PDFName.of("ExtGState"), PDFDict);
      const state = states?.lookup(PDFName.of(tokens[0]!.slice(1)), PDFDict);

      opacity = state?.lookupMaybe(PDFName.of("CA"), PDFNumber)?.asNumber() ?? opacity;
      blendMode = state?.lookupMaybe(PDFName.of("BM"), PDFName)?.decodeText() ?? blendMode;
    }
    if (op === "cm") matrix = concatenate(matrix, args as Matrix);
    if (op === "RG") stroke = args;
    if (op === "rg") fill = args;
    if (op === "w") width = Number(args[0]);
    if (op === "m" || op === "l" || op === "c") {
      const [a, b, c, d, e, f] = matrix;
      const [x, y] = args.slice(-2) as [number, number];

      points.push({ x: a * x + c * y + e, y: b * x + d * y + f });
      segments.push(op);
    }
    if (op === "B" || op === "S") {
      const xs = points.map(({ x }) => x);
      const ys = points.map(({ y }) => y);
      const x = Math.min(...xs);
      const y = Math.min(...ys);

      return {
        bounds: { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y },
        points, opacity, blendMode,
        matrix, stroke, fill: op === "B" ? fill : null, width, segments: segments.join(""),
      };
    }
  }

  throw new Error("No stroked path on the exported page");
}
