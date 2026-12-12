import type { ObjectBounds, ObjectId, PageObject } from "@editor/document/model/primitive";
import type { Rect, RectPoint } from "@/shared/lib/rect";

/** One line of text on the page, with the x of every caret position inside it (see measureCharOffsets). */
export interface TextRun {
  id: ObjectId;
  rect: Rect;
  text: string;
  charOffsetList: number[];
}

/** A caret between two characters: before character `charIndex` of run `runIndex` (reading order). */
export interface TextCaret {
  runIndex: number;
  charIndex: number;
}

/** How far from text a press may land and still start a selection, in page units. */
export const CARET_START_TOLERANCE = 8;
/** Highlight reaches a little above and below the glyphs, like a marker stroke. */
export const TEXT_HIGHLIGHT_PADDING = 2;

function centerY(rect: Rect): number {
  return rect.position.y + rect.height / 2;
}

/** Text runs in reading order: lines top to bottom, runs on a line left to right. */
export function toTextRunList(
  objectList: PageObject[],
  boundsById: Record<ObjectId, ObjectBounds>,
  measure: (text: string, width: number) => number[],
): TextRun[] {
  const runList = objectList.flatMap((pageObject): TextRun[] => {
    const bounds = boundsById[pageObject.id];

    if (pageObject.type !== "text" || bounds === undefined || pageObject.text.length === 0) {
      return [];
    }

    return [{
      id: pageObject.id,
      rect: { position: pageObject.position, width: bounds.width, height: bounds.height },
      text: pageObject.text,
      charOffsetList: measure(pageObject.text, bounds.width),
    }];
  });
  const lineList: TextRun[][] = [];

  for (const run of [...runList].sort((first, second) => centerY(first.rect) - centerY(second.rect))) {
    const line = lineList.at(-1);
    const lineRun = line?.[0];

    if (line !== undefined && lineRun !== undefined
      && Math.abs(centerY(lineRun.rect) - centerY(run.rect)) < Math.min(lineRun.rect.height, run.rect.height) / 2) {
      line.push(run);
    } else {
      lineList.push([run]);
    }
  }

  return lineList.flatMap((line) => line.sort((first, second) => first.rect.position.x - second.rect.position.x));
}

function distanceOutside(from: number, start: number, size: number): number {
  return Math.max(0, start - from, from - (start + size));
}

/**
 * The caret nearest to a point: first the closest line, then the closest run on it, then the nearest gap
 * between characters. With `maxDistance`, a point farther than that from any text gives no caret.
 */
export function caretAt(point: RectPoint, runList: TextRun[], maxDistance = Infinity): TextCaret | null {
  let found: { runIndex: number; dy: number; dx: number } | null = null;

  for (const [runIndex, { rect }] of runList.entries()) {
    const dy = distanceOutside(point.y, rect.position.y, rect.height);
    const dx = distanceOutside(point.x, rect.position.x, rect.width);

    if (found === null || dy < found.dy || (dy === found.dy && dx < found.dx)) {
      found = { runIndex, dy, dx };
    }
  }

  const run = found === null ? undefined : runList[found.runIndex];

  if (found === null || run === undefined || Math.max(found.dx, found.dy) > maxDistance) {
    return null;
  }

  const localX = point.x - run.rect.position.x;
  let charIndex = 0;

  run.charOffsetList.forEach((offset, index) => {
    if (Math.abs(offset - localX) < Math.abs((run.charOffsetList[charIndex] ?? 0) - localX)) {
      charIndex = index;
    }
  });

  return { runIndex: found.runIndex, charIndex };
}

function compareCarets(first: TextCaret, second: TextCaret): number {
  return first.runIndex - second.runIndex || first.charIndex - second.charIndex;
}

/**
 * What to paint for the text between two carets, whichever way the pointer went: the partial first
 * and last runs and every run between them whole — one rectangle per run.
 */
export function toSelectionRectList(runList: TextRun[], anchor: TextCaret, focus: TextCaret): Rect[] {
  const [start, end] = compareCarets(anchor, focus) <= 0 ? [anchor, focus] : [focus, anchor];
  const rectList: Rect[] = [];

  for (let runIndex = start.runIndex; runIndex <= end.runIndex; runIndex += 1) {
    const run = runList[runIndex];

    if (run === undefined) continue;

    const fromChar = runIndex === start.runIndex ? start.charIndex : 0;
    const toChar = runIndex === end.runIndex ? end.charIndex : run.text.length;
    const fromX = run.charOffsetList[fromChar] ?? 0;
    const toX = run.charOffsetList[toChar] ?? run.rect.width;

    if (toX - fromX < 1) continue;

    rectList.push({
      position: { x: run.rect.position.x + fromX, y: run.rect.position.y - TEXT_HIGHLIGHT_PADDING },
      width: toX - fromX,
      height: run.rect.height + TEXT_HIGHLIGHT_PADDING * 2,
    });
  }

  return rectList;
}
