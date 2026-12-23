import { describe, expect, it } from "vitest";
import type { PageObject } from "@editor/document/model/primitive";
import { detectPlaces, fieldsForPlaces, type PageToRead } from "./detect-places";

/** Text where each character is 5 units wide and the line 12 high. */
function pageWith(lineList: { id: string; text: string; x: number; y: number }[], extra: PageObject[] = []): PageToRead {
  return {
    pageId: "page-1",
    objectList: [...lineList.map(({ id, text, x, y }): PageObject => ({ id, type: "text", text, position: { x, y }, fontSize: 10 })), ...extra],
    boundsById: Object.fromEntries(lineList.map(({ id, text }) => [id, { width: text.length * 5, height: 12 }])),
  };
}

describe("detectPlaces", () => {
  it("makes a blank a field named by the words before it, its bottom on the blank's line", () => {
    const [place] = detectPlaces([pageWith([{ id: "t1", text: "Company: ________", x: 100, y: 200 }])]);

    expect(place).toMatchObject({ kind: "text", name: "Company", position: { x: 145, y: 198 }, width: 40, height: 15 });
  });

  it("tells a date and a signature by their words, and finds several blanks on a line", () => {
    const placeList = detectPlaces([
      pageWith([
        { id: "t1", text: "Date: ______  Client signature: __________", x: 0, y: 0 },
        { id: "t2", text: "Підпис", x: 0, y: 40 },
        { id: "t3", text: "____________", x: 40, y: 40 },
      ]),
    ]);

    expect(placeList.map(({ kind, name }) => [kind, name])).toEqual([
      ["date", "Date"],
      ["signature", "Client signature"],
      ["signature", "Підпис"],
    ]);
  });

  it("makes a drawn box a checkbox named by the words after it", () => {
    const [place] = detectPlaces([pageWith([{ id: "t1", text: "☐ Paper copy ☐ Email", x: 0, y: 0 }])]);

    expect(place).toMatchObject({ kind: "checkbox", name: "Paper copy", width: 10, height: 10 });
  });

  it("leaves out a place a field already covers, and short runs of underscores", () => {
    const field: PageObject = {
      id: "f1", type: "form-field", fieldKind: "text", position: { x: 150, y: 195 }, width: 40, height: 15, ordinal: 1, name: "", required: false,
      fontSize: null, hint: "", multiline: false, radioGroup: null, optionList: [], dateFormat: null, value: "", checked: false, signature: null,
    };

    expect(detectPlaces([pageWith([{ id: "t1", text: "Company: ________", x: 100, y: 200 }], [field])])).toEqual([]);
    expect(detectPlaces([pageWith([{ id: "t1", text: "snake_case __init__", x: 0, y: 0 }])])).toEqual([]);
  });
});

describe("fieldsForPlaces", () => {
  it("numbers the new fields on from the document's, by kind, with the found names", () => {
    const placeList = detectPlaces([pageWith([{ id: "t1", text: "Name: ______ Date: ______ City: ______", x: 0, y: 0 }])]);
    const existing: PageObject[] = [
      {
        id: "f1", type: "form-field", fieldKind: "text", position: { x: 0, y: 500 }, width: 1, height: 1, ordinal: 4, name: "", required: false,
        fontSize: null, hint: "", multiline: false, radioGroup: null, optionList: [], dateFormat: null, value: "", checked: false, signature: null,
      },
    ];

    expect(fieldsForPlaces(placeList, existing).map(({ field }) => [field.fieldKind, field.ordinal, field.name, field.dateFormat])).toEqual([
      ["text", 5, "Name", null],
      ["date", 1, "Date", "MM/DD/YYYY"],
      ["text", 6, "City", null],
    ]);
  });
});
