export interface Hsv {
  /** 0–360 */
  h: number;
  /** 0–1 */
  s: number;
  /** 0–1 */
  v: number;
}

const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

/** "#RRGGBB" in lower case, or null for anything that is not six hex digits (with or without "#"). */
export function normalizeHex(input: string): string | null {
  const match = HEX_COLOR.exec(input.trim());

  return match?.[1] === undefined ? null : `#${match[1].toLowerCase()}`;
}

export function hexToHsv(hex: string): Hsv {
  const value = parseInt((normalizeHex(hex) ?? "#000000").slice(1), 16);
  const r = ((value >> 16) & 0xff) / 255;
  const g = ((value >> 8) & 0xff) / 255;
  const b = (value & 0xff) / 255;
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  let h = 0;

  if (delta > 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
  }

  return { h: (h * 60 + 360) % 360, s: max === 0 ? 0 : delta / max, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (offset: number) => {
    const k = (offset + h / 60) % 6;

    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  const toHex = (fraction: number) => Math.round(fraction * 255).toString(16).padStart(2, "0");

  return `#${toHex(channel(5))}${toHex(channel(3))}${toHex(channel(1))}`;
}
