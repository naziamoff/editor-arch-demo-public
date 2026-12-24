import { describe, expect, it } from "vitest";
import type { PageObject } from "@editor/document/model/primitive";
import { nextOrdinal, placeFormField } from "./place-form-field";

const page = { width: 612, height: 792 };
const size = { width: 150, height: 21 };

describe("placeFormField", () => {
  it("centres the field on the point", () => {
    expect(placeFormField("text", size, { x: 300, y: 400 }, page, 1)).toEqual({
      fieldKind: "text",
      position: { x: 225, y: 390 },
      width: 150,
      height: 21,
      ordinal: 1,
      name: "",
      required: false,
      fontSize: null,
      hint: "",
      multiline: false,
      radioGroup: null,
      optionList: [],
      dateFormat: null,
      value: "",
      checked: false,
      signature: null,
    });
  });

  it("gives a date field its format and a radio button its group, and neither to the other kinds", () => {
    expect(placeFormField("date", size, { x: 300, y: 400 }, page, 1)).toMatchObject({ dateFormat: "MM/DD/YYYY", radioGroup: null });
    expect(placeFormField("radio", size, { x: 300, y: 400 }, page, 1, 2)).toMatchObject({ dateFormat: null, radioGroup: 2 });
    expect(placeFormField("text", size, { x: 300, y: 400 }, page, 1, 2)).toMatchObject({ dateFormat: null, radioGroup: null });
  });

  it("keeps the field inside the page, a little off its edges", () => {
    expect(placeFormField("text", size, { x: 10, y: 5 }, page, 1).position).toEqual({ x: 6, y: 6 });
    expect(placeFormField("text", size, { x: 610, y: 790 }, page, 1).position).toEqual({ x: 456, y: 765 });
  });
});

describe("nextOrdinal", () => {
  const field = (ordinal: number): PageObject => ({
    id: `form-field-${ordinal}`,
    type: "form-field",
    fieldKind: "text",
    position: { x: 0, y: 0 },
    width: 10,
    height: 10,
    ordinal,
    name: "",
    required: false,
    fontSize: null,
    hint: "",
    multiline: false,
    radioGroup: null,
    optionList: [],
    dateFormat: null,
    value: "",
    checked: false,
    signature: null,
  });

  it("is one past the highest number of its kind, so a deleted field's number is not given again while a later one stands", () => {
    expect(nextOrdinal([], "text")).toBe(1);
    expect(nextOrdinal([field(1), field(3)], "text")).toBe(4);
  });

  it("counts form fields only", () => {
    expect(nextOrdinal([{ id: "h", type: "highlight", position: { x: 0, y: 0 }, width: 1, height: 1, color: "#ff0" }], "text")).toBe(1);
  });
});

describe("placeFormField on a turned page", () => {
  it("turns the field back so it stands upright, centred on the point, the box it takes kept inside the page", () => {
    const placed = placeFormField("text", size, { x: 300, y: 400 }, page, 1, null, 90);

    expect(placed).toMatchObject({ position: { x: 226, y: 390 }, width: 150, height: 21, rotation: 270 });
    // Near the page's top edge: the box it takes is 150 tall there, so it moves down to fit.
    expect(placeFormField("text", size, { x: 300, y: 10 }, page, 1, null, 90).position).toEqual({ x: 226, y: 71 });
  });

  it("leaves the turn out on an unturned page", () => {
    expect(placeFormField("text", size, { x: 300, y: 400 }, page, 1)).not.toHaveProperty("rotation");
  });
});
