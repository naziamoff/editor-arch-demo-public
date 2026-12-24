import type { Point } from "@editor/document/model/primitive";
import type { BoxSize } from "./page-turn";

const MIN_LINE_WIDTH = 10;

export type MeasureWidth = (text: string) => number;

/**
 * Room for a line that starts at `start` and is read `rotation` degrees clockwise from the page's own right, up to
 * the edge of a page `pageSize` big. Upright text has the page's width less its left; text turned 90° runs down.
 */
export function availableLineWidth(pageSize: BoxSize, start: Point, rotation = 0): number {
  const radians = (rotation * Math.PI) / 180;
  const dx = Math.round(Math.cos(radians) * 1e9) / 1e9;
  const dy = Math.round(Math.sin(radians) * 1e9) / 1e9;
  const reachList = [
    dx > 0 ? (pageSize.width - start.x) / dx : dx < 0 ? -start.x / dx : Infinity,
    dy > 0 ? (pageSize.height - start.y) / dy : dy < 0 ? -start.y / dy : Infinity,
  ];

  return Math.max(MIN_LINE_WIDTH, Math.min(...reachList));
}

/** Splits a word that alone is wider than the line into the longest fitting pieces (at least one character each). */
function splitLongWord(word: string, maxWidth: number, measureWidth: MeasureWidth): string[] {
  const pieceList: string[] = [];
  let piece = "";

  for (const char of word) {
    if (piece.length > 0 && measureWidth(piece + char) > maxWidth) {
      pieceList.push(piece);
      piece = char;
    } else {
      piece += char;
    }
  }

  if (piece.length > 0) pieceList.push(piece);

  return pieceList;
}

/** Greedy word wrap using measured widths, so lines break where the rendered text actually runs out of room. */
export function wrapTextToLines(text: string, maxWidth: number, measureWidth: MeasureWidth): string[] {
  const wordList = text.split(/\s+/).filter((word) => word.length > 0);
  const lineList: string[] = [];
  let current = "";

  for (const word of wordList) {
    const candidate = current.length === 0 ? word : `${current} ${word}`;

    if (measureWidth(candidate) <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current.length > 0) lineList.push(current);

    if (measureWidth(word) <= maxWidth) {
      current = word;
      continue;
    }

    const pieceList = splitLongWord(word, maxWidth, measureWidth);

    lineList.push(...pieceList.slice(0, -1));
    current = pieceList.at(-1) ?? "";
  }

  if (current.length > 0) lineList.push(current);

  return lineList;
}
