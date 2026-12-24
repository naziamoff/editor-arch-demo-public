import type { FormFieldFields, FormFieldKind, ObjectBounds, ObjectId, PageId, PageObject, Point } from "@editor/document/model/primitive";

/** A page as detection reads it: its objects and the box each takes. */
export interface PageToRead {
  pageId: PageId;
  objectList: readonly PageObject[];
  boundsById: Readonly<Record<ObjectId, ObjectBounds>>;
}

/** A place to fill in, found on a page: what field it asks for, and where. */
export interface FoundPlace {
  /** Stays the same while the page does, so leaving a place out survives a new search. */
  key: string;
  pageId: PageId;
  kind: FormFieldKind;
  /** The words before the blank, as the field's name; empty when there are none. */
  name: string;
  position: Point;
  width: number;
  height: number;
}

/** A blank to write on: four underscores or more. */
const BLANK = /_{4,}/g;
/** A box to tick, as fonts draw it. */
const TICK_BOX = /[☐□▢❑]/g;
/** Words that say what a blank is for, in the languages the editor knows. */
const SIGNATURE_WORDS = /\b(signature|sign here|signed)\b|підпис/i;
const DATE_WORDS = /\bdate\b|дата/i;
/** Words further back than this belong to something else. */
const MAX_NAME_LENGTH = 40;
/** Text whose boxes' bottoms are closer than this, in page units, reads as one line. */
const LINE_TOLERANCE = 4;

interface TextOnPage {
  text: string;
  position: Point;
  width: number;
  height: number;
  fontSize: number;
}

/** The last words before a blank: after the blank before it, without the colon that ends a label. */
function nameFrom(before: string): string {
  const words = before.split(/_{4,}|[☐□▢❑]/).at(-1) ?? "";
  const name = words.replace(/[\s:：.]+$/u, "").replace(/^[\s:：.,;]+/u, "").trim();

  return name.length > MAX_NAME_LENGTH ? name.slice(name.length - MAX_NAME_LENGTH).replace(/^\S*\s/, "") : name;
}

function kindFor(name: string): FormFieldKind {
  if (SIGNATURE_WORDS.test(name)) return "signature";
  if (DATE_WORDS.test(name)) return "date";

  return "text";
}

/** The words to the left of `x` on the line of `line`, from the text before it on the page. */
function wordsBefore(textList: readonly TextOnPage[], line: TextOnPage, x: number): string {
  const bottom = line.position.y + line.height;

  return textList
    .filter((other) => other !== line && Math.abs(other.position.y + other.height - bottom) < LINE_TOLERANCE && other.position.x + other.width <= x + 1)
    .sort((a, b) => a.position.x - b.position.x)
    .map((other) => other.text)
    .join(" ");
}

/** The words to the right of a box, up to the next box or blank: a checkbox's label stands after it. */
function wordsAfter(text: string): string {
  return nameFrom((text.split(/_{4,}|[☐□▢❑]/)[0] ?? "").trim());
}

const overlaps = (a: { position: Point; width: number; height: number }, b: { position: Point; width: number; height: number }) =>
  a.position.x < b.position.x + b.width && b.position.x < a.position.x + a.width && a.position.y < b.position.y + b.height && b.position.y < a.position.y + a.height;

/**
 * The places to fill in on the pages: lines of underscores become text, date or signature fields by the words
 * before them, boxes drawn as characters become checkboxes named by the words after them. A place a field already
 * covers is not offered again.
 */
export function detectPlaces(pageList: readonly PageToRead[]): FoundPlace[] {
  return pageList.flatMap(({ pageId, objectList, boundsById }) => {
    const textList: TextOnPage[] = objectList.flatMap((pageObject) => {
      const bounds = boundsById[pageObject.id];

      // Fields stand upright on the page; a blank in text set sideways would need a field turned with it.
      return pageObject.type === "text" && bounds !== undefined && pageObject.text.length > 0 && (pageObject.rotation ?? 0) === 0
        ? [{ text: pageObject.text, position: pageObject.position, width: bounds.width, height: bounds.height, fontSize: pageObject.fontSize }]
        : [];
    });
    const fieldList = objectList.filter((pageObject) => pageObject.type === "form-field");
    const placeList: FoundPlace[] = [];

    for (const line of textList) {
      // The text's box is shared out evenly: close enough to place a field on its blank.
      const charWidth = line.width / line.text.length;

      for (const match of line.text.matchAll(BLANK)) {
        const x = line.position.x + match.index * charWidth;
        const before = `${wordsBefore(textList, line, line.position.x)} ${line.text.slice(0, match.index)}`;
        const name = nameFrom(before);
        const kind = kindFor(name);
        const height = Math.round(kind === "signature" ? Math.max(28, line.fontSize * 2.6) : Math.max(14, line.fontSize * 1.5));

        placeList.push({
          key: `${pageId}:blank:${Math.round(x)}:${Math.round(line.position.y)}`,
          pageId,
          kind,
          name,
          // On the blank's line: its bottom where the underscores are.
          position: { x: Math.round(x), y: Math.round(line.position.y + line.height - height + 1) },
          width: Math.round(match[0].length * charWidth),
          height,
        });
      }

      for (const match of line.text.matchAll(TICK_BOX)) {
        const x = line.position.x + match.index * charWidth;
        const size = Math.round(Math.max(10, line.fontSize * 0.9));

        placeList.push({
          key: `${pageId}:box:${Math.round(x)}:${Math.round(line.position.y)}`,
          pageId,
          kind: "checkbox",
          name: wordsAfter(line.text.slice(match.index + 1)),
          position: { x: Math.round(x), y: Math.round(line.position.y + (line.height - size) / 2) },
          width: size,
          height: size,
        });
      }
    }

    return placeList.filter((place) => !fieldList.some((field) => overlaps(field, place)));
  });
}

/**
 * The fields for the places taken, numbered on from the fields of their kind the document has. Each starts as
 * Add fields would place it, with the found name.
 */
export function fieldsForPlaces(placeList: readonly FoundPlace[], allObjectList: readonly PageObject[]): { pageId: PageId; field: FormFieldFields }[] {
  const ordinalByKind = new Map<FormFieldKind, number>();

  for (const pageObject of allObjectList) {
    if (pageObject.type === "form-field") ordinalByKind.set(pageObject.fieldKind, Math.max(ordinalByKind.get(pageObject.fieldKind) ?? 0, pageObject.ordinal));
  }

  return placeList.map((place) => {
    const ordinal = (ordinalByKind.get(place.kind) ?? 0) + 1;

    ordinalByKind.set(place.kind, ordinal);

    return {
      pageId: place.pageId,
      field: {
        fieldKind: place.kind,
        position: place.position,
        width: place.width,
        height: place.height,
        ordinal,
        name: place.name,
        required: false,
        fontSize: null,
        hint: "",
        multiline: false,
        radioGroup: null,
        optionList: [],
        dateFormat: place.kind === "date" ? "MM/DD/YYYY" : null,
        value: "",
        checked: false,
        signature: null,
      },
    };
  });
}
