/**
 * The card the focus goes to on an arrow key, Home or End, in a grid of `count` cards laid in rows of `columnCount`;
 * null for any other key or past the edge.
 */
export function nextFocusIndex(index: number, key: string, columnCount: number, count: number): number | null {
  const stepByKey: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -Math.max(1, columnCount),
    ArrowDown: Math.max(1, columnCount),
  };

  if (key === "Home") return 0;
  if (key === "End") return count - 1;

  const step = stepByKey[key];

  if (step === undefined) return null;

  const next = index + step;

  return next >= 0 && next < count ? next : null;
}
