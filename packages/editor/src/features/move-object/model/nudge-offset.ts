import type { Point } from "@editor/document/model/primitive";
import { isTextEntryTag } from "@/shared/lib/is-text-entry-tag";

/** How far one press of an arrow moves the selected object, in page units; with Shift, the long step. */
export const NUDGE_STEP = 1;
export const NUDGE_LONG_STEP = 10;

interface NudgeKeyEvent {
  key: string;
  isShiftPressed: boolean;
  /** ⌘, Ctrl or Alt: the arrow belongs to another shortcut. */
  isOtherModifierPressed: boolean;
  targetTagName: string | null;
}

const DIRECTION_BY_KEY: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** How far an arrow key moves the selected object, or null when the key is not for that. */
export function nudgeOffset({ key, isShiftPressed, isOtherModifierPressed, targetTagName }: NudgeKeyEvent): Point | null {
  const direction = DIRECTION_BY_KEY[key];

  if (direction === undefined || isOtherModifierPressed || isTextEntryTag(targetTagName)) return null;

  const step = isShiftPressed ? NUDGE_LONG_STEP : NUDGE_STEP;

  return { x: direction.x * step, y: direction.y * step };
}
