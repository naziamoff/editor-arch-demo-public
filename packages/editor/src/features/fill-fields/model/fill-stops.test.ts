import { describe, expect, it } from "vitest";
import type { PageObject } from "@editor/document/model/primitive";
import { fillStopList, focusFieldOf, isStopFilled, isStopRequired, stopIndexOf } from "./fill-stops";
import { testField } from "./test-field";

const radio = (id: string, x: number, y: number, radioGroup: number, overrides = {}) =>
  testField(id, { fieldKind: "radio", position: { x, y }, width: 14, height: 14, radioGroup, ...overrides });

describe("fillStopList", () => {
  it("goes page by page, line by line, left to right", () => {
    const objectListByPage: Record<string, PageObject[]> = {
      "page-1": [testField("below", { position: { x: 10, y: 300 } }), testField("right", { position: { x: 300, y: 100 } }), testField("left", { position: { x: 10, y: 102 } })],
      "page-2": [testField("next-page", { position: { x: 0, y: 0 } })],
    };

    const stopList = fillStopList(["page-1", "page-2"], (pageId) => objectListByPage[pageId] ?? []);

    expect(stopList.map((stop) => stop.key)).toEqual(["left", "right", "below", "next-page"]);
  });

  it("makes the buttons of a radio group one stop, where its first button stands, across pages", () => {
    const objectListByPage: Record<string, PageObject[]> = {
      "page-1": [radio("yes", 10, 100, 1), testField("name", { position: { x: 10, y: 200 } }), radio("no", 10, 300, 1)],
      "page-2": [radio("maybe", 10, 10, 1), radio("other", 10, 50, 2)],
    };

    const stopList = fillStopList(["page-1", "page-2"], (pageId) => objectListByPage[pageId] ?? []);

    expect(stopList.map((stop) => stop.fieldList.map(({ field }) => field.id))).toEqual([["yes", "no", "maybe"], ["name"], ["other"]]);
    expect(stopIndexOf(stopList, "maybe")).toBe(0);
  });
});

describe("a stop", () => {
  const stopOf = (...fieldList: PageObject[]) => fillStopList(["page-1"], () => fieldList)[0]!;

  it("is filled in by text, a tick, a picked button or a signature", () => {
    expect(isStopFilled(stopOf(testField("a")))).toBe(false);
    expect(isStopFilled(stopOf(testField("a", { value: "x" })))).toBe(true);
    expect(isStopFilled(stopOf(testField("a", { fieldKind: "checkbox", checked: true })))).toBe(true);
    expect(isStopFilled(stopOf(radio("a", 0, 0, 1), radio("b", 0, 20, 1, { checked: true })))).toBe(true);
    expect(isStopFilled(stopOf(testField("a", { fieldKind: "signature", signature: { width: 1, height: 1, color: "#000", strokeList: [], outlineList: [] } })))).toBe(true);
  });

  it("is required when any of its buttons is, and puts the caret in its picked button", () => {
    const group = stopOf(radio("a", 0, 0, 1), radio("b", 0, 20, 1, { required: true, checked: true }));

    expect(isStopRequired(group)).toBe(true);
    expect(focusFieldOf(group)?.field.id).toBe("b");
  });
});

describe("reading order on a turned page", () => {
  it("goes down the page as it is shown", () => {
    const objectList: PageObject[] = [testField("lower-on-page", { position: { x: 100, y: 400 } }), testField("higher-on-page", { position: { x: 300, y: 100 } })];
    const shape = { width: 612, height: 792, turn: 90 as const };

    // Turned 90°, the page's x runs down the screen: the field nearer its left edge comes first.
    expect(fillStopList(["page-1"], () => objectList, () => shape).map((stop) => stop.key)).toEqual(["lower-on-page", "higher-on-page"]);
    expect(fillStopList(["page-1"], () => objectList).map((stop) => stop.key)).toEqual(["higher-on-page", "lower-on-page"]);
  });
});
