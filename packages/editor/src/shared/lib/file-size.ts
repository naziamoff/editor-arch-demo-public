const UNIT_LIST = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

/** A file's size as people read it, in the editor's language: 512 bytes, 24 kB, 2.4 MB. */
export function formatFileSize(byteLength: number, locale: string): string {
  let size = Math.max(0, byteLength);
  let unitIndex = 0;

  while (size >= 1000 && unitIndex < UNIT_LIST.length - 1) {
    size /= 1000;
    unitIndex += 1;
  }

  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: UNIT_LIST[unitIndex],
    unitDisplay: unitIndex === 0 ? "long" : "short",
    maximumFractionDigits: size < 10 && unitIndex > 0 ? 1 : 0,
  }).format(size);
}
