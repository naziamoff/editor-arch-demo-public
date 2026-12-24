import type { FormFieldObject, PageId, PageObject, PageTurn } from "@editor/document/model/primitive";
import { footprintOf, shownBoxOf } from "@/shared/lib/page-turn";

/** A field and the page it is on. */
export interface PlacedField {
  pageId: PageId;
  field: FormFieldObject;
}

/** One step of filling in: a field, or a whole radio group, whose buttons are one choice. */
export interface FillStop {
  key: string;
  /** In reading order; one entry but for a radio group. */
  fieldList: readonly PlacedField[];
}

/** Fields whose bottoms are closer than this, in page units, read as one line: left to right. */
const LINE_TOLERANCE = 6;

/** A page's size and turn, so the form reads as the page is shown. */
export interface PageShape {
  width: number;
  height: number;
  turn: PageTurn;
}

/**
 * The stops of the form in reading order: page by page, line by line, left to right, as each page is shown. The
 * buttons of a radio group make one stop, where its first button stands.
 */
export function fillStopList(
  pageIdList: readonly PageId[],
  objectListOf: (pageId: PageId) => readonly PageObject[],
  pageShapeOf: (pageId: PageId) => PageShape | undefined = () => undefined,
): FillStop[] {
  const placedList = pageIdList.flatMap((pageId) => {
    const shape = pageShapeOf(pageId);
    const shownBox = (field: FormFieldObject) =>
      shape === undefined ? footprintOf(field) : shownBoxOf(footprintOf(field), shape, shape.turn);
    const bottomOf = (field: FormFieldObject) => {
      const box = shownBox(field);

      return box.y + box.height;
    };
    const readingOrder = (a: FormFieldObject, b: FormFieldObject) =>
      Math.abs(bottomOf(a) - bottomOf(b)) < LINE_TOLERANCE ? shownBox(a).x - shownBox(b).x : bottomOf(a) - bottomOf(b);

    return objectListOf(pageId)
      .filter((pageObject): pageObject is FormFieldObject => pageObject.type === "form-field")
      .sort(readingOrder)
      .map((field) => ({ pageId, field }));
  });
  const stopList: { key: string; fieldList: PlacedField[] }[] = [];

  for (const placed of placedList) {
    const { field } = placed;
    const key = field.fieldKind === "radio" && field.radioGroup !== null ? `radio-group-${field.radioGroup}` : field.id;
    const stop = stopList.find((candidate) => candidate.key === key);

    if (stop === undefined) stopList.push({ key, fieldList: [placed] });
    else stop.fieldList.push(placed);
  }

  return stopList;
}

/** Something is filled in: text, a picked option, a tick, a picked button of the group, or a signature. */
export function isStopFilled(stop: FillStop): boolean {
  return stop.fieldList.some(({ field }) => field.value !== "" || field.checked || field.signature !== null);
}

/** The reader has to fill it in: Required belongs to the whole group. */
export function isStopRequired(stop: FillStop): boolean {
  return stop.fieldList.some(({ field }) => field.required);
}

/** The stop the field is part of; -1 when it is none. */
export function stopIndexOf(stopList: readonly FillStop[], fieldId: string | null): number {
  return stopList.findIndex((stop) => stop.fieldList.some(({ field }) => field.id === fieldId));
}

/** The field a stop puts the caret in: the picked button of a group, or its first. */
export function focusFieldOf(stop: FillStop): PlacedField | undefined {
  return stop.fieldList.find(({ field }) => field.checked) ?? stop.fieldList[0];
}
