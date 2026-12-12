/** Parses what was typed in a number field: clamped, to one decimal; null when it is not a number. */
export function parseFieldNumber(input: string, min: number, max: number): number | null {
  const value = Number(input.trim().replace(",", "."));

  if (input.trim() === "" || !Number.isFinite(value)) {
    return null;
  }

  return Math.round(Math.min(max, Math.max(min, value)) * 10) / 10;
}
