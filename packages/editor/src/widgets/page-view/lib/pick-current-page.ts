/** The page with the largest visible share; the earlier page wins a tie. Null when no page is in view. */
export function pickCurrentPage(pageIdList: readonly string[], visibleRatioById: ReadonlyMap<string, number>): string | null {
  let currentPageId: string | null = null;
  let currentRatio = 0;

  for (const pageId of pageIdList) {
    const ratio = visibleRatioById.get(pageId) ?? 0;

    if (ratio > currentRatio) {
      currentPageId = pageId;
      currentRatio = ratio;
    }
  }

  return currentPageId;
}
