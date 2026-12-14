/**
 * Which pixels of a picture are ink. A pixel counts when it is mostly opaque and dark enough: a scan of a signature on
 * white paper and a PNG with a transparent background both work. The ink's colour is the average of those pixels.
 */
export interface InkMask {
  mask: Uint8Array;
  /** `#rrggbb`; black when nothing is ink. */
  color: string;
  inkCount: number;
}

/** Lightness (0–255) a pixel must stay under to count as ink. */
const MAX_INK_LIGHTNESS = 170;
const MIN_INK_ALPHA = 128;

function toHex(value: number): string {
  return Math.round(value).toString(16).padStart(2, "0");
}

export function inkMaskOf(rgba: Uint8ClampedArray, width: number, height: number, { anyOpaque = false } = {}): InkMask {
  const mask = new Uint8Array(width * height);
  let red = 0;
  let green = 0;
  let blue = 0;
  let inkCount = 0;

  for (let index = 0; index < width * height; index += 1) {
    const r = rgba[index * 4] ?? 0;
    const g = rgba[index * 4 + 1] ?? 0;
    const b = rgba[index * 4 + 2] ?? 0;
    const alpha = rgba[index * 4 + 3] ?? 0;
    const lightness = 0.299 * r + 0.587 * g + 0.114 * b;

    if (alpha >= MIN_INK_ALPHA && (anyOpaque || lightness <= MAX_INK_LIGHTNESS)) {
      mask[index] = 1;
      red += r;
      green += g;
      blue += b;
      inkCount += 1;
    }
  }

  const color = inkCount === 0 ? "#000000" : `#${toHex(red / inkCount)}${toHex(green / inkCount)}${toHex(blue / inkCount)}`;

  return { mask, color, inkCount };
}

/** The size a picture is drawn at before it is traced: its longer side at most `maxSide`. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));

  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
