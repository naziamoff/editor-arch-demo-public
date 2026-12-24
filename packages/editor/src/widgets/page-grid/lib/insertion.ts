/** A card's box in the grid's own coordinates, so scrolling does not change it. */
export interface CardBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface GridPoint {
  x: number;
  y: number;
}

/** Where dropped pages would go, and where the line that shows it stands. */
export interface Insertion {
  /** The place in the order: the pages go before the card at this index, or at the end when it is the card count. */
  index: number;
  /** The cards on either side of the line in its row, which move apart to make room for it. */
  leftIndex: number | null;
  rightIndex: number | null;
  /** The line's middle and top, in grid coordinates. */
  lineX: number;
  lineTop: number;
}

function rowListOf(boxList: readonly CardBox[]): number[][] {
  const rowList: number[][] = [];

  boxList.forEach((box, index) => {
    const lastRow = rowList.at(-1);
    const lastBox = lastRow === undefined ? undefined : boxList[lastRow[0] as number];

    if (lastRow !== undefined && lastBox?.top === box.top) lastRow.push(index);
    else rowList.push([index]);
  });

  return rowList;
}

/**
 * The place under the point: in the row the point is level with (the first or the last row when it is above or below
 * them all), before the first card whose middle is right of it, or after the row's last card.
 */
export function insertionAt(point: GridPoint, boxList: readonly CardBox[], columnGap: number): Insertion | null {
  const rowList = rowListOf(boxList);
  const levelRowList = rowList.filter((indexList) => (boxList[indexList[0] as number] as CardBox).top <= point.y);
  const row = levelRowList.at(-1) ?? rowList[0];

  if (row === undefined) return null;

  const lineTop = (boxList[row[0] as number] as CardBox).top;
  const rowPosition = row.findIndex((index) => {
    const box = boxList[index] as CardBox;

    return box.left + box.width / 2 > point.x;
  });

  if (rowPosition === -1) {
    const lastIndex = row.at(-1) as number;
    const lastBox = boxList[lastIndex] as CardBox;

    return { index: lastIndex + 1, leftIndex: lastIndex, rightIndex: null, lineX: lastBox.left + lastBox.width + columnGap / 2, lineTop };
  }

  const index = row[rowPosition] as number;

  return {
    index,
    leftIndex: rowPosition === 0 ? null : (row[rowPosition - 1] as number),
    rightIndex: index,
    lineX: (boxList[index] as CardBox).left - columnGap / 2,
    lineTop,
  };
}
