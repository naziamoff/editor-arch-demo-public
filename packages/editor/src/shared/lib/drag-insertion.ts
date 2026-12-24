/** A card's box in its list's own coordinates, so scrolling does not change it. */
export interface CardBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ListPoint {
  x: number;
  y: number;
}

/**
 * How the cards are laid out: "rows" wrap left to right, top to bottom, like the page grid; "column" stands them one
 * under another, like the thumbnails panel.
 */
export type CardFlow = "rows" | "column";

/** Where dropped pages would go, and where the line that shows it stands. */
export interface Insertion {
  /** The place in the order: the pages go before the card at this index, or at the end when it is the card count. */
  index: number;
  /** The cards on either side of the line, which move apart to make room for it: left and right, or above and below. */
  previousIndex: number | null;
  nextIndex: number | null;
  /** Where the line starts, in list coordinates: its middle and top in rows, its left and middle in a column. */
  lineX: number;
  lineY: number;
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
 * In rows: in the row the point is level with (the first or the last row when it is above or below them all), before
 * the first card whose middle is right of it, or after the row's last card.
 */
function insertionInRows(point: ListPoint, boxList: readonly CardBox[], gap: number): Insertion | null {
  const rowList = rowListOf(boxList);
  const levelRowList = rowList.filter((indexList) => (boxList[indexList[0] as number] as CardBox).top <= point.y);
  const row = levelRowList.at(-1) ?? rowList[0];

  if (row === undefined) return null;

  const lineY = (boxList[row[0] as number] as CardBox).top;
  const rowPosition = row.findIndex((index) => {
    const box = boxList[index] as CardBox;

    return box.left + box.width / 2 > point.x;
  });

  if (rowPosition === -1) {
    const lastIndex = row.at(-1) as number;
    const lastBox = boxList[lastIndex] as CardBox;

    return { index: lastIndex + 1, previousIndex: lastIndex, nextIndex: null, lineX: lastBox.left + lastBox.width + gap / 2, lineY };
  }

  const index = row[rowPosition] as number;

  return {
    index,
    previousIndex: rowPosition === 0 ? null : (row[rowPosition - 1] as number),
    nextIndex: index,
    lineX: (boxList[index] as CardBox).left - gap / 2,
    lineY,
  };
}

/** In a column: before the first card whose middle is below the point, or after the last card. */
function insertionInColumn(point: ListPoint, boxList: readonly CardBox[], gap: number): Insertion | null {
  const lastBox = boxList.at(-1);

  if (lastBox === undefined) return null;

  const index = boxList.findIndex((box) => box.top + box.height / 2 > point.y);

  if (index === -1) {
    return { index: boxList.length, previousIndex: boxList.length - 1, nextIndex: null, lineX: lastBox.left, lineY: lastBox.top + lastBox.height + gap / 2 };
  }

  const box = boxList[index] as CardBox;

  return { index, previousIndex: index === 0 ? null : index - 1, nextIndex: index, lineX: box.left, lineY: box.top - gap / 2 };
}

/** The place under the point. `gap` is the space between neighbouring cards, which the line stands in the middle of. */
export function insertionAt(point: ListPoint, boxList: readonly CardBox[], gap: number, flow: CardFlow): Insertion | null {
  return flow === "rows" ? insertionInRows(point, boxList, gap) : insertionInColumn(point, boxList, gap);
}
