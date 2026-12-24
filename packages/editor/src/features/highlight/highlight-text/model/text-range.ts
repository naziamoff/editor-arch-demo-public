import type { ObjectBounds, ObjectId, PageObject } from "@editor/document/model/primitive";
import { pointAlongTurn } from "@/shared/lib/page-turn";
import type { Rect, RectPoint } from "@/shared/lib/rect";

/**
 * One line of text on the page, with the x of every caret position inside it (see measureCharOffsets). `rect` is in
 * the run's reading frame: the page turned back by `rotation`, so the run lies along x whichever way it is set.
 */
export interface TextRun {
  id: ObjectId;
  rect: Rect;
  /** Degrees clockwise the text is turned on the page, about its start; 0 to 359. */
  rotation: number;
  text: string;
  charOffsetList: number[];
}

/** A stretch of highlight in page units, turned `rotation` degrees clockwise about its centre when set. */
export interface HighlightRect extends Rect {
  rotation?: number;
}

const ORIGIN = { x: 0, y: 0 };

/** A point of the page in the reading frame of text turned `rotation`: the page turned back by it. */
function toReadingFrame(point: RectPoint, rotation: number): RectPoint {
  return pointAlongTurn(ORIGIN, point, -rotation);
}

/** A box of a reading frame back on the page: where its centre lands, the box turned about it. */
function fromReadingFrame(rect: Rect, rotation: number): HighlightRect {
  if (rotation === 0) return rect;

  const center = pointAlongTurn(ORIGIN, { x: rect.position.x + rect.width / 2, y: rect.position.y + rect.height / 2 }, rotation);

  return {
    position: { x: center.x - rect.width / 2, y: center.y - rect.height / 2 },
    width: rect.width,
    height: rect.height,
    rotation,
  };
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

/**
 * Text runs in reading order: lines top to bottom, runs on a line left to right, as each reads. Text turned one way
 * comes after text turned less, upright text first.
 */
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

    const rotation = ((Math.round(pageObject.rotation ?? 0) % 360) + 360) % 360;

    return [{
      id: pageObject.id,
      rect: { position: toReadingFrame(pageObject.position, rotation), width: bounds.width, height: bounds.height },
      rotation,
      text: pageObject.text,
      charOffsetList: measure(pageObject.text, bounds.width),
    }];
  });
  const lineList: TextRun[][] = [];
  const byReading = (first: TextRun, second: TextRun) =>
    first.rotation - second.rotation || centerY(first.rect) - centerY(second.rect);

  for (const run of [...runList].sort(byReading)) {
    const line = lineList.at(-1);
    const lineRun = line?.[0];

    if (line !== undefined && lineRun !== undefined && lineRun.rotation === run.rotation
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

  for (const [runIndex, { rect, rotation }] of runList.entries()) {
    const framePoint = toReadingFrame(point, rotation);
    const dy = distanceOutside(framePoint.y, rect.position.y, rect.height);
    const dx = distanceOutside(framePoint.x, rect.position.x, rect.width);

    if (found === null || dy < found.dy || (dy === found.dy && dx < found.dx)) {
      found = { runIndex, dy, dx };
    }
  }

  const run = found === null ? undefined : runList[found.runIndex];

  if (found === null || run === undefined || Math.max(found.dx, found.dy) > maxDistance) {
    return null;
  }

  const localX = toReadingFrame(point, run.rotation).x - run.rect.position.x;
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
 * and last runs and every run between them whole — one rectangle per run, turned with its run.
 */
export function toSelectionRectList(runList: TextRun[], anchor: TextCaret, focus: TextCaret): HighlightRect[] {
  const [start, end] = compareCarets(anchor, focus) <= 0 ? [anchor, focus] : [focus, anchor];
  const rectList: HighlightRect[] = [];

  for (let runIndex = start.runIndex; runIndex <= end.runIndex; runIndex += 1) {
    const run = runList[runIndex];

    if (run === undefined) continue;

    const fromChar = runIndex === start.runIndex ? start.charIndex : 0;
    const toChar = runIndex === end.runIndex ? end.charIndex : run.text.length;
    const fromX = run.charOffsetList[fromChar] ?? 0;
    const toX = run.charOffsetList[toChar] ?? run.rect.width;

    if (toX - fromX < 1) continue;

    rectList.push(
      fromReadingFrame(
        {
          position: { x: run.rect.position.x + fromX, y: run.rect.position.y - TEXT_HIGHLIGHT_PADDING },
          width: toX - fromX,
          height: run.rect.height + TEXT_HIGHLIGHT_PADDING * 2,
        },
        run.rotation,
      ),
    );
  }

  return rectList;
}
