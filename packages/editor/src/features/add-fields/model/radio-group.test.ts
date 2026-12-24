import { describe, expect, it } from "vitest";
import type { PageObject } from "@editor/document/model/primitive";
import { groupFrame, groupMates, nextOptionPlace, nextRadioGroup, radioGroupSummaryList, type RadioButton } from "./radio-group";

const page = { width: 612, height: 792 };

const radio = (id: string, x: number, y: number, radioGroup = 1): RadioButton => ({
  id,
  type: "form-field",
  fieldKind: "radio",
  position: { x, y },
  width: 14,
  height: 14,
  ordinal: 1,
  name: "",
  required: false,
  fontSize: null,
  hint: "",
  multiline: false,
  radioGroup,
  optionList: [],
  dateFormat: null,
  value: "",
  checked: false,
  signature: null,
});

describe("groups", () => {
  it("number a new group one past the highest", () => {
    expect(nextRadioGroup([])).toBe(1);
    expect(nextRadioGroup([radio("a", 0, 0, 2), radio("b", 0, 0, 5)])).toBe(6);
  });

  it("list a group's buttons top to bottom, and count each group's buttons", () => {
    const objectList: PageObject[] = [radio("c", 60, 140), radio("a", 60, 100), radio("x", 60, 120, 2)];

    expect(groupMates(objectList, 1).map(({ id }) => id)).toEqual(["a", "c"]);
    expect(radioGroupSummaryList(objectList)).toEqual([
      { group: 1, buttonCount: 2 },
      { group: 2, buttonCount: 1 },
    ]);
  });

  it("frame their buttons with air all round", () => {
    expect(groupFrame([radio("a", 60, 100), radio("b", 60, 124)])).toEqual({ x: 52, y: 92, width: 30, height: 54 });
  });
});

describe("nextOptionPlace", () => {
  it("goes under the last button, keeping the spacing of the last two", () => {
    const mateList = [radio("a", 60, 100), radio("b", 60, 124)];

    expect(nextOptionPlace(mateList, mateList, page)).toEqual({ x: 60, y: 148, width: 14, height: 14 });
  });

  it("takes a button and a gap under a lone button, past a field in the way", () => {
    const lone = radio("a", 60, 100);
    const inTheWay = radio("z", 60, 122, 3);

    expect(nextOptionPlace([lone], [lone, inTheWay], page)).toEqual({ x: 60, y: 144, width: 14, height: 14 });
  });

  it("goes to the right at the foot of the page", () => {
    const last = radio("a", 60, 770);

    expect(nextOptionPlace([last], [last], page)).toEqual({ x: 82, y: 770, width: 14, height: 14 });
  });
});

describe("the next button on a turned page", () => {
  it("goes under the last one as the page is shown", () => {
    const upright = { ...radio("r1", 100, 100), rotation: 270 };

    // A page turned 90° shows its x going down the screen.
    expect(nextOptionPlace([upright], [upright], page, 90)).toEqual({ x: 122, y: 100, width: 14, height: 14 });
  });
});
