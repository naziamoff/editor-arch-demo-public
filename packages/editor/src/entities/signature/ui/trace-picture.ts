import type { SignatureDrawing } from "@editor/document/model/primitive";
import { drawingFromOutlines } from "../model/build-drawing";
import { fitWithin, inkMaskOf } from "../model/ink-mask";
import { MAX_UPLOAD_SIDE } from "../model/signature-config";
import { traceInk } from "../model/trace-outline";

/** Typed text is drawn at this size and twice that resolution, then traced: fine enough for any size on the page. */
const TYPE_FONT_SIZE = 56;
const TYPE_PIXEL_RATIO = 2;

function canvasOf(width: number, height: number): CanvasRenderingContext2D | null {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  return canvas.getContext("2d", { willReadFrequently: true });
}

/** Typed text in a handwriting face, traced into outlines. Null when the text has no ink. */
export function traceTypedText(text: string, fontFamily: string, color: string): SignatureDrawing | null {
  const fontSize = TYPE_FONT_SIZE * TYPE_PIXEL_RATIO;
  const font = `${fontSize}px ${fontFamily}`;
  const probe = canvasOf(1, 1);

  if (probe === null || text.trim() === "") return null;

  probe.font = font;

  // Room round the text for swashes that reach past its advance width.
  const margin = fontSize;
  const width = Math.ceil(probe.measureText(text).width + margin * 2);
  const height = Math.ceil(fontSize * 2.2);
  const context = canvasOf(width, height);

  if (context === null) return null;

  context.font = font;
  context.textBaseline = "middle";
  context.fillStyle = "#000";
  context.fillText(text, margin, height / 2);

  const { mask } = inkMaskOf(context.getImageData(0, 0, width, height).data, width, height, { anyOpaque: true });

  return drawingFromOutlines(traceInk(mask, width, height, { tolerance: 0.9, minArea: 3 }), color, TYPE_PIXEL_RATIO);
}

/**
 * An uploaded picture brought down to 1200 px on its longer side, laid on white and traced: dark pixels are the ink,
 * and their average is its colour. Null when there is no ink.
 */
export async function tracePicture(file: Blob): Promise<SignatureDrawing | null> {
  const bitmap = await createImageBitmap(file);
  const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_UPLOAD_SIDE);
  const context = canvasOf(width, height);

  if (context === null) return null;

  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const { mask, color, inkCount } = inkMaskOf(context.getImageData(0, 0, width, height).data, width, height);

  if (inkCount === 0) return null;

  return drawingFromOutlines(traceInk(mask, width, height, { tolerance: 1, minArea: 6 }), color);
}
