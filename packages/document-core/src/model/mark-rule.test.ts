import { describe, expect, it } from "vitest";
import { markBounds, markFormFields, markPaint, resizeMark, rotateMark, toRgb } from "./mark-rule";
import type { FormFieldObject, InkObject, ShapeObject, SignatureObject } from "./primitive";

const blueBox: ShapeObject = {
  id: "shape-1",
  type: "shape",
  position: { x: 40, y: 60 },
  shapeKind: "rect",
  start: { x: 0, y: 0 },
  end: { x: 120, y: 50 },
  strokeColor: "#2f7bff",
  fillColor: null,
  strokeWidth: 2,
  cornerRadius: 0,
};

const greenInk: InkObject = {
  id: "ink-1",
  type: "ink",
  position: { x: 40, y: 60 },
  brush: "pen",
  pointList: [{ x: 0, y: 0 }, { x: 20, y: 10 }, { x: 40, y: 0 }],
  color: "#16a34a",
  width: 3,
  opacity: 100,
};

/** Drawn 100 × 40 and placed at half size: a hand-drawn line and one traced outline. */
const signature: SignatureObject = {
  id: "signature-1",
  type: "signature",
  position: { x: 100, y: 200 },
  width: 50,
  height: 20,
  role: "signature",
  drawing: {
    width: 100,
    height: 40,
    color: "#1f3a93",
    strokeList: [{ pointList: [{ x: 0, y: 40 }, { x: 50, y: 0 }, { x: 100, y: 40 }], width: 4 }],
    outlineList: [[{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 }]],
  },
};

const textField: FormFieldObject = {
  id: "form-field-1",
  type: "form-field",
  fieldKind: "text",
  position: { x: 60, y: 555 },
  width: 228,
  height: 21,
  ordinal: 3,
  name: "",
  required: true,
  fontSize: null,
  hint: "",
  multiline: false,
  radioGroup: null,
  optionList: [],
  dateFormat: null,
  value: "",
  checked: false,
  signature: null,
};

describe("form fields", () => {
  it("paint nothing and give the form one field in their box", () => {
    expect(markBounds(textField)).toEqual({ width: 228, height: 21 });
    expect(markPaint(textField)).toEqual([]);
    expect(markFormFields(textField)).toEqual([
      { kind: "text", name: "Text 3", x: 60, y: 555, width: 228, height: 21, required: true, fontSize: null, hint: "", multiline: false, value: "" },
    ]);
  });

  it("give a checkbox as a checkbox of the form, without a text size or lines", () => {
    const checkBox: FormFieldObject = { ...textField, fieldKind: "checkbox", width: 14, height: 14, ordinal: 2, fontSize: 12, multiline: true };

    expect(markFormFields(checkBox)).toEqual([{ kind: "checkbox", name: "Checkbox 2", x: 60, y: 555, width: 14, height: 14, required: true, hint: "", checked: false }]);
  });

  it("give a signature field as a place to sign, without a text size or lines", () => {
    const signature: FormFieldObject = { ...textField, fieldKind: "signature", fontSize: 12, multiline: true, hint: "Sign here" };

    expect(markFormFields(signature)).toEqual([{ kind: "signature", name: "Signature 3", x: 60, y: 555, width: 228, height: 21, required: true, hint: "Sign here" }]);
  });

  it("carry what was filled in, and leave out a picked option the dropdown no longer has", () => {
    expect(markFormFields({ ...textField, value: "Ferrow" })[0]).toMatchObject({ kind: "text", value: "Ferrow" });
    expect(markFormFields({ ...textField, fieldKind: "checkbox", checked: true })[0]).toMatchObject({ kind: "checkbox", checked: true });
    expect(markFormFields({ ...textField, fieldKind: "dropdown", optionList: ["A", "B"], value: "B" })[0]).toMatchObject({ value: "B" });
    expect(markFormFields({ ...textField, fieldKind: "dropdown", optionList: ["A"], value: "B" })[0]).toMatchObject({ value: "" });
    expect(markFormFields({ ...textField, fieldKind: "dropdown", optionList: ["A", "B"], value: " B " })[0]).toMatchObject({ value: "B" });
  });

  it("give a date field its format, month first when none was picked", () => {
    const date: FormFieldObject = { ...textField, fieldKind: "date", fontSize: 10, value: "03/14/2026" };

    expect(markFormFields(date)).toEqual([
      { kind: "date", name: "Date 3", x: 60, y: 555, width: 228, height: 21, required: true, fontSize: 10, hint: "", dateFormat: "MM/DD/YYYY", value: "03/14/2026" },
    ]);
    expect(markFormFields({ ...date, dateFormat: "DD.MM.YYYY" })[0]).toMatchObject({ dateFormat: "DD.MM.YYYY" });
  });

  it("paint a signed signature field's signature in its box, and give the form nothing for it", () => {
    const drawing = { width: 100, height: 40, color: "#1f3a93", strokeList: [{ pointList: [{ x: 0, y: 40 }, { x: 100, y: 0 }], width: 4 }], outlineList: [] };
    const signed: FormFieldObject = { ...textField, fieldKind: "signature", signature: drawing };

    expect(markFormFields(signed)).toEqual([]);
    expect(markPaint(signed)).toHaveLength(1);
    expect(markPaint({ ...signed, signature: null })).toEqual([]);
  });

  it("give a dropdown its options, without the empty ones and the repeats", () => {
    const dropdown: FormFieldObject = { ...textField, fieldKind: "dropdown", fontSize: 11, optionList: [" Denmark ", "", "Norway", "Denmark"] };

    expect(markFormFields(dropdown)).toEqual([
      { kind: "dropdown", name: "Dropdown 3", x: 60, y: 555, width: 228, height: 21, required: true, fontSize: 11, hint: "", optionList: ["Denmark", "Norway"], value: "" },
    ]);
  });

  it("take the new box whole on resize", () => {
    expect(resizeMark(textField, { position: { x: 10, y: 20 }, width: 100, height: 30 })).toEqual({
      ...textField,
      position: { x: 10, y: 20 },
      width: 100,
      height: 30,
    });
  });

  it("are the only marks that add to the form", () => {
    expect([blueBox, greenInk, signature].flatMap(markFormFields)).toEqual([]);
  });
});

describe("toRgb", () => {
  it("reads hex and rgb() colours, and falls back to yellow", () => {
    expect(toRgb("#ff0000")).toEqual({ r: 1, g: 0, b: 0 });
    expect(toRgb("rgb(0, 255, 0)")).toEqual({ r: 0, g: 1, b: 0 });
    expect(toRgb("yellow")).toEqual({ r: 1, g: 1, b: 0 });
  });

  it("reads each channel of rgb() and rgba() on its own, spaces or none", () => {
    const blue = { r: 51 / 255, g: 102 / 255, b: 204 / 255 };

    expect(toRgb("rgb(51, 102, 204)")).toEqual(blue);
    expect(toRgb("rgb(51,102,204)")).toEqual(blue);
    expect(toRgb("rgba( 51 , 102 , 204 , 0.5)")).toEqual(blue);
    expect(toRgb("  #3366cc ")).toEqual(blue);
  });

  it("paints yellow for a colour that only looks like one", () => {
    const yellow = { r: 1, g: 1, b: 0 };

    expect(toRgb("#3366cc80")).toEqual(yellow);
    expect(toRgb("x#3366cc")).toEqual(yellow);
    expect(toRgb("not rgb(51, 102, 204)")).toEqual(yellow);
    expect(toRgb("rgb(51, 102)")).toEqual(yellow);
  });
});

describe("mark paint", () => {
  it("paints a highlight as a see-through filled box where it lies", () => {
    expect(
      markPaint({ id: "h", type: "highlight", position: { x: 10, y: 20 }, width: 50, height: 8, color: "#ffff00" }),
    ).toEqual([{ kind: "fill-rect", x: 10, y: 20, width: 50, height: 8, color: { r: 1, g: 1, b: 0 }, opacity: 0.45 }]);
  });

  it("strokes a shape's path on the page, with round caps and no fill unless it has one", () => {
    const [paint] = markPaint(blueBox);

    expect(paint).toMatchObject({
      kind: "path",
      pathData: expect.stringMatching(/^M40 60/),
      stroke: { width: 2, opacity: 1, lineCap: "round", lineJoin: "miter" },
      fill: null,
      blendMode: "normal",
    });
  });

  it("fills a closed shape but never a line", () => {
    expect(markPaint({ ...blueBox, fillColor: "#2f7bff" })[0]).toMatchObject({ fill: toRgb("#2f7bff") });
    expect(markPaint({ ...blueBox, shapeKind: "line", fillColor: "#2f7bff" })[0]).toMatchObject({ fill: null });
  });

  it("strokes a drawing with round joins as a smoothed curve, a highlighter wide, see-through and multiplied", () => {
    expect(markPaint(greenInk)[0]).toMatchObject({
      kind: "path",
      pathData: expect.stringContaining("C"),
      stroke: { lineCap: "round", lineJoin: "round", width: 3 },
    });
    expect(markPaint({ ...greenInk, brush: "highlighter" })[0]).toMatchObject({
      stroke: { width: 15, opacity: 0.4 },
      blendMode: "multiply",
    });
  });
});

describe("signature paint", () => {
  it("fills the traced outlines and strokes the drawn lines, as vectors scaled into its box", () => {
    const [outline, line] = markPaint(signature);
    const color = toRgb("#1f3a93");

    expect(outline).toEqual({
      kind: "path",
      pathData: expect.stringMatching(/^M100 205C.*Z$/),
      stroke: { color, width: 0, opacity: 1, lineCap: "butt", lineJoin: "miter" },
      fill: color,
      blendMode: "normal",
    });
    expect(line).toEqual({
      kind: "path",
      pathData: expect.stringMatching(/^M100 220C.*L150 220$/),
      stroke: { color, width: 2, opacity: 1, lineCap: "round", lineJoin: "round" },
      fill: null,
      blendMode: "normal",
    });
  });

  it("paints only lines for a drawing with no outlines", () => {
    expect(markPaint({ ...signature, drawing: { ...signature.drawing, outlineList: [] } })).toHaveLength(1);
  });
});

describe("mark bounds", () => {
  it("measures each type from its own geometry", () => {
    expect(markBounds(blueBox)).toEqual({ width: 120, height: 50 });
    expect(markBounds(greenInk)).toEqual({ width: 40, height: 10 });
    expect(markBounds(signature)).toEqual({ width: 50, height: 20 });
  });
});

describe("mark resize", () => {
  const frame = { position: { x: 10, y: 20 }, width: 240, height: 25 };

  it("sets a highlight's and a signature's box as given", () => {
    expect(resizeMark({ id: "h", type: "highlight", position: { x: 0, y: 0 }, width: 50, height: 8, color: "#ff0" }, frame))
      .toMatchObject(frame);
    expect(resizeMark(signature, frame)).toEqual({ ...signature, ...frame });
  });

  it("scales a shape's ends with its box and keeps its stroke", () => {
    const resized = resizeMark(blueBox, frame);

    expect(resized).toEqual({ ...blueBox, position: frame.position, start: { x: 0, y: 0 }, end: { x: 240, y: 25 } });
    expect(markBounds(resized)).toEqual({ width: 240, height: 25 });
  });

  it("keeps a level line level", () => {
    const line: ShapeObject = { ...blueBox, shapeKind: "line", start: { x: 0, y: 0 }, end: { x: 100, y: 0 } };

    expect(resizeMark(line, { position: { x: 0, y: 0 }, width: 50, height: 30 })).toMatchObject({ start: { x: 0, y: 0 }, end: { x: 50, y: 0 } });
  });

  it("keeps an upright line upright", () => {
    const line: ShapeObject = { ...blueBox, shapeKind: "line", start: { x: 0, y: 0 }, end: { x: 0, y: 100 } };

    expect(resizeMark(line, { position: { x: 0, y: 0 }, width: 50, height: 30 })).toMatchObject({ start: { x: 0, y: 0 }, end: { x: 0, y: 30 } });
  });

  it("scales a stroke's points and keeps its thickness", () => {
    const resized = resizeMark(greenInk, { position: { x: 0, y: 0 }, width: 80, height: 5 });

    expect(resized.pointList).toEqual([{ x: 0, y: 0 }, { x: 40, y: 5 }, { x: 80, y: 0 }]);
    expect(resized.width).toBe(3);
    expect(markBounds(resized)).toEqual({ width: 80, height: 5 });
  });
});

describe("mark rotation", () => {
  it("keeps the angle within one turn and leaves it out at a whole turn", () => {
    expect(rotateMark(blueBox, -90).rotation).toBe(270);
    expect(rotateMark(rotateMark(blueBox, 45), 360)).toEqual(blueBox);
  });

  it("turns every command of a turned mark about its box's centre", () => {
    const commandList = markPaint(rotateMark(signature, 30));

    expect(commandList.length).toBeGreaterThan(0);
    expect(commandList.every((command) => command.rotation?.angle === 30)).toBe(true);
    expect(commandList[0]?.rotation?.center).toEqual({ x: 125, y: 210 });
    expect(markPaint(blueBox)[0]?.rotation).toBeUndefined();
  });

  it("keeps the turn through a resize", () => {
    expect(resizeMark(rotateMark(blueBox, 15), { position: { x: 0, y: 0 }, width: 10, height: 10 }).rotation).toBe(15);
  });
});

describe("turned form fields", () => {
  it("give the form their turn with their box, and no turn when upright", () => {
    expect(markFormFields({ ...textField, rotation: 270 })[0]).toMatchObject({ x: 60, y: 555, width: 228, height: 21, rotation: 270 });
    expect(markFormFields(textField)[0]).not.toHaveProperty("rotation");
  });
});
