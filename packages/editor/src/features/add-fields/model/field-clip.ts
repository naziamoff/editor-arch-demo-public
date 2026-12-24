import type { FormFieldFields, FormFieldObject, ObjectBounds, PageId, PageObject, PageTurn, Point } from "@editor/document/model/primitive";
import { footprintOf, shownBoxOf } from "@/shared/lib/page-turn";
import { positionForShownAt, shownPageOf } from "./shown-frame";

/** The clipboard type a copied field goes under; its value is the clip's id, the field itself stays in the editor. */
export const FIELD_CLIP_TYPE = "application/x-proteus-form-field";

/** Between a pasted field and one it would cover, in page units. */
export const PASTE_GAP = 8;

/** How many times a paste steps past fields at its spot before it settles anyway. */
const MAX_PASTE_STEP_COUNT = 60;

export interface FieldClip {
  id: string;
  /** The page the field was on when it was copied. */
  pageId: PageId;
  field: FormFieldObject;
}

/** A part of a page, in page units. */
export interface PageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function isCentreInside(box: PageRect, rect: PageRect): boolean {
  const centreX = box.x + box.width / 2;
  const centreY = box.y + box.height / 2;

  return centreX >= rect.x && centreX <= rect.x + rect.width && centreY >= rect.y && centreY <= rect.y + rect.height;
}

/** Whether a paste goes back to the field's own page: only while its place there is on screen. */
export function isPlaceInView(field: FormFieldObject, visible: PageRect | null): boolean {
  return visible !== null && isCentreInside(footprintOf(field), visible);
}

/**
 * Where a pasted field lands on its page: at the copied field's place while that is on screen, in the middle of the
 * part on screen otherwise. A field already there pushes it a field's height and a gap down (up at the page's foot),
 * so pasting again makes a column. Down and up are as the page is shown, turned by `turn`. Kept on the page, on
 * whole page units.
 */
export function pastePosition(
  field: FormFieldObject,
  visible: PageRect | null,
  takenList: readonly Point[],
  page: ObjectBounds,
  turn: PageTurn = 0,
): Point {
  const box = footprintOf(field);
  let { x, y } = box;

  if (visible !== null && !isCentreInside(box, visible)) {
    x = visible.x + (visible.width - box.width) / 2;
    y = visible.y + (visible.height - box.height) / 2;
  }

  const shown = shownBoxOf({ x, y, width: box.width, height: box.height }, page, turn);
  const shownPage = shownPageOf(page, turn);
  const positionAt = (shownX: number, shownY: number) => positionForShownAt({ x: shownX, y: shownY }, field, page, turn);
  const step = shown.height + PASTE_GAP;
  const stepY = shown.y + shown.height + step <= shownPage.height ? step : -step;
  let shownY = shown.y;
  const isTaken = () => {
    const at = positionAt(shown.x, shownY);

    return takenList.some((taken) => Math.abs(taken.x - at.x) < 2 && Math.abs(taken.y - at.y) < 2);
  };

  for (let count = 0; count < MAX_PASTE_STEP_COUNT && isTaken(); count += 1) shownY += stepY;

  const keep = (value: number, room: number) => Math.max(0, Math.min(room, value));

  return positionAt(keep(shown.x, shownPage.width - shown.width), keep(shownY, shownPage.height - shown.height));
}

/**
 * The pasted field: the copied one at `position`. It gets its number back when no field of its kind has it, as
 * after Cut; otherwise the next one.
 */
export function pastedFormField(field: FormFieldObject, position: Point, allObjectList: readonly PageObject[], nextOrdinal: number): FormFieldFields {
  const isOrdinalTaken = allObjectList.some(
    (pageObject) => pageObject.type === "form-field" && pageObject.fieldKind === field.fieldKind && pageObject.ordinal === field.ordinal,
  );

  return {
    fieldKind: field.fieldKind,
    position,
    ...(field.rotation === undefined ? {} : { rotation: field.rotation }),
    width: field.width,
    height: field.height,
    ordinal: isOrdinalTaken ? nextOrdinal : field.ordinal,
    name: field.name,
    required: field.required,
    fontSize: field.fontSize,
    hint: field.hint,
    multiline: field.multiline,
    radioGroup: field.radioGroup,
    optionList: field.optionList,
    dateFormat: field.dateFormat,
    // A copy is a new place to fill in.
    value: "",
    checked: false,
    signature: null,
  };
}
