import type { FormFieldObject, ObjectBounds, PageObject, PageTurn, Point } from "@editor/document/model/primitive";
import { footprintOf, pageBoxOf } from "@/shared/lib/page-turn";
import { shownFootprintOf, shownPageOf } from "./shown-frame";

/** The air between a group's buttons and its frame, in page units. */
export const GROUP_FRAME_PADDING = 8;

/** Between a group's last button and the next one, when the buttons give no spacing of their own, in page units. */
const OPTION_GAP = 8;

/** The air a new button keeps from any other field on the page, in page units. */
const FIELD_CLEARANCE = 4;

/** Spacing between two buttons taken over for the next one: from a little over a button's height to this, in page units. */
const MAX_KEPT_STEP = 48;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type RadioButton = FormFieldObject & { fieldKind: "radio"; radioGroup: number };

export function isRadioButton(pageObject: PageObject): pageObject is RadioButton {
  return pageObject.type === "form-field" && pageObject.fieldKind === "radio" && pageObject.radioGroup !== null;
}

/** The box the field takes on the page, turned with it. */
function boxOf(field: FormFieldObject): Box {
  return footprintOf(field);
}

/** The number for a new group: one past the highest any radio button of the file has. */
export function nextRadioGroup(allObjectList: readonly PageObject[]): number {
  return allObjectList.reduce((highest, pageObject) => (isRadioButton(pageObject) ? Math.max(highest, pageObject.radioGroup) : highest), 0) + 1;
}

/** The buttons of `group` on one page, top to bottom, then left to right. */
export function groupMates(objectList: readonly PageObject[], group: number): RadioButton[] {
  return objectList
    .filter(isRadioButton)
    .filter((button) => button.radioGroup === group)
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
}

/** Each group with a button on the page, by its number, with its buttons there. */
export function groupsOnPage(objectList: readonly PageObject[]): { group: number; mateList: RadioButton[] }[] {
  const groupList = [...new Set(objectList.filter(isRadioButton).map((button) => button.radioGroup))].sort((a, b) => a - b);

  return groupList.map((group) => ({ group, mateList: groupMates(objectList, group) }));
}

/** The frame around a group's buttons, and the place of the next one when given, with air all round. */
export function groupFrame(mateList: readonly RadioButton[], extra?: Box): Box {
  const boxList = [...mateList.map(boxOf), ...(extra === undefined ? [] : [extra])];
  const left = Math.min(...boxList.map((box) => box.x)) - GROUP_FRAME_PADDING;
  const top = Math.min(...boxList.map((box) => box.y)) - GROUP_FRAME_PADDING;
  const right = Math.max(...boxList.map((box) => box.x + box.width)) + GROUP_FRAME_PADDING;
  const bottom = Math.max(...boxList.map((box) => box.y + box.height)) + GROUP_FRAME_PADDING;

  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Where the group's next button goes, as the box it takes on the page: under its last one, as far as the last two are
 * apart (or a button and a gap), past any field in the way; with no room left under it, to its right in the same row,
 * then to its left. Under, right and left are as the page is shown, turned by `turn`.
 */
export function nextOptionPlace(
  mateList: readonly RadioButton[],
  pageObjectList: readonly PageObject[],
  page: ObjectBounds,
  turn: PageTurn = 0,
): Box {
  if (turn === 0) return nextShownOptionPlace(mateList, pageObjectList, page);

  // Worked out on the page as shown, with every field where it shows, then brought back.
  const toShown = <F extends FormFieldObject>(field: F): F => {
    const shown = shownFootprintOf(field, page, turn);
    const { rotation: _rotation, ...rest } = field;

    return { ...rest, position: { x: shown.x, y: shown.y }, width: shown.width, height: shown.height } as F;
  };
  const shownMateList = mateList.map(toShown).sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
  const shownObjectList = pageObjectList.map((pageObject) => (pageObject.type === "form-field" ? toShown(pageObject) : pageObject));

  return pageBoxOf(nextShownOptionPlace(shownMateList, shownObjectList, shownPageOf(page, turn)), page, turn);
}

function nextShownOptionPlace(mateList: readonly RadioButton[], pageObjectList: readonly PageObject[], page: ObjectBounds): Box {
  const last = mateList[mateList.length - 1];

  if (last === undefined) throw new Error("a group has at least one button");

  const before = mateList[mateList.length - 2];
  const { width, height } = last;
  const spacing = before !== undefined && Math.abs(before.position.x - last.position.x) < width ? last.position.y - before.position.y : 0;
  const step = spacing >= height + FIELD_CLEARANCE && spacing <= MAX_KEPT_STEP ? spacing : height + OPTION_GAP;
  const fieldBoxList = pageObjectList.filter((pageObject) => pageObject.type === "form-field").map((pageObject) => boxOf(pageObject));
  const isFree = (x: number, y: number) =>
    !fieldBoxList.some(
      (box) =>
        x < box.x + box.width + FIELD_CLEARANCE &&
        x + width + FIELD_CLEARANCE > box.x &&
        y < box.y + box.height + FIELD_CLEARANCE &&
        y + height + FIELD_CLEARANCE > box.y,
    );
  const placeAt = (point: Point): Box => ({ x: point.x, y: point.y, width, height });

  for (let y = last.position.y + step; y + height <= page.height - OPTION_GAP; y += step) {
    if (isFree(last.position.x, y)) return placeAt({ x: last.position.x, y });
  }

  for (let x = last.position.x + width + OPTION_GAP; x + width <= page.width - OPTION_GAP; x += width + OPTION_GAP) {
    if (isFree(x, last.position.y)) return placeAt({ x, y: last.position.y });
  }

  let x = last.position.x - width - OPTION_GAP;

  while (x > OPTION_GAP && !isFree(x, last.position.y)) x -= width + OPTION_GAP;

  return placeAt({ x: Math.max(OPTION_GAP, x), y: last.position.y });
}

/** The groups of the file by number, each with how many buttons it has, for the group menu. */
export function radioGroupSummaryList(allObjectList: readonly PageObject[]): { group: number; buttonCount: number }[] {
  const countByGroup = new Map<number, number>();

  for (const pageObject of allObjectList) {
    if (isRadioButton(pageObject)) countByGroup.set(pageObject.radioGroup, (countByGroup.get(pageObject.radioGroup) ?? 0) + 1);
  }

  return [...countByGroup].sort(([a], [b]) => a - b).map(([group, buttonCount]) => ({ group, buttonCount }));
}
