/** Where ↑ and ↓ take the focus in the rail: to the neighbour, wrapping round at the ends. */
export function nextFunctionalIndex(index: number, count: number, key: string): number | null {
  if (count === 0) return null;
  if (key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;

  return null;
}
