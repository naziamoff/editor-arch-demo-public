import { PDFDict, PDFDocument, type PDFForm, PDFName, PDFSignature, PDFString } from "pdf-lib";
import { expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import type { DocumentPrimitive, FormFieldKind, FormFieldObject, InkBrush, NewMarkObject, ShapeKind } from "@editor/document/model/primitive";
import { readPaintedPath } from "./testing/read-painted-path";
import { openLikeTheEditor } from "./testing/open-like-the-editor";

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };
const pageHeight = 800;
const position = { x: 60, y: 145 };
const start = { x: 0, y: 0 };
const end = { x: 120, y: 80 };

async function exportMark(mark: NewMarkObject) {
  const file = await PDFDocument.create();
  file.addPage([600, pageHeight]);
  const { session } = await openLikeTheEditor(await file.save());

  await session.submitChange(applyList, [{ kind: "insert-mark-object", pageId: "page-1", mark }]);

  return PDFDocument.load(await session.exportBytes());
}

const shape = { position, start, end, strokeColor: "#336699", strokeWidth: 3, cornerRadius: 0, fillColor: "#ffcc00" };
const stroke = [0.2, 0.4, 0.6];
const fill = [1, 0.8, 0];
const bounds = { x: position.x, y: pageHeight - position.y - end.y, width: end.x, height: end.y };

const shapeCases = {
  rect: { segments: "mlll", fill },
  ellipse: { segments: "mcccc", fill },
  line: { segments: "ml", fill: null },
  arrow: { segments: "mlmll", fill: null },
} satisfies Record<ShapeKind, { segments: string; fill: number[] | null }>;

it.each(Object.entries(shapeCases))("exports the %s with its outline and fill where it was drawn", async (kind, expected) => {
  const file = await exportMark({ ...shape, type: "shape", shapeKind: kind as ShapeKind });

  const path = readPaintedPath(file.getPage(0));

  expect(path).toMatchObject({ ...expected, bounds, stroke, width: 3 });
  if (kind === "arrow") {
    // The shaft ends and the two wings meet at the end of the drag.
    const tip = { x: position.x + end.x, y: pageHeight - position.y - end.y };
    expect(path.points[0]).toEqual({ x: position.x, y: pageHeight - position.y });
    expect(path.points[1]).toEqual(tip);
    expect(path.points[3]).toEqual(tip);
  }
});

const inkCases = {
  pen: { width: 3, opacity: 0.8, blendMode: "Normal" },
  marker: { width: 7.2, opacity: 0.72, blendMode: "Normal" },
  highlighter: { width: 15, opacity: 0.4, blendMode: "Multiply" },
} satisfies Record<InkBrush, { width: number; opacity: number; blendMode: string }>;

it.each(Object.entries(inkCases))("exports the %s stroke where it was drawn with its width, opacity and blend mode", async (brush, expected) => {
  const file = await exportMark({
    type: "ink", brush: brush as InkBrush, position, pointList: [start, { x: 45, y: 65 }, end],
    color: "#336699", width: 3, opacity: 80,
  });

  expect(readPaintedPath(file.getPage(0))).toMatchObject({ ...expected, bounds, stroke, fill: null, segments: "mcl" });
});

it("exports a rectangle turned clockwise about its centre", async () => {
  const file = await exportMark({ ...shape, type: "shape", shapeKind: "rect", rotation: 90 });
  const path = readPaintedPath(file.getPage(0));

  // The page flip followed by a quarter turn around (120, 615) in PDF space.
  expect(path.matrix).toEqual([expect.closeTo(0), -1, -1, expect.closeTo(0), 305, 735]);
  expect(path.bounds).toEqual({ x: 80, y: 555, width: 80, height: 120 });
});

const field = {
  position, width: 160, height: 40, ordinal: 1, name: "Company", required: true,
  fontSize: null, hint: "", multiline: false, radioGroup: null, optionList: [],
  dateFormat: null, value: "", checked: false, signature: null,
};

interface FieldCase {
  input: Partial<FormFieldObject>;
  check(form: PDFForm): void;
}

const fieldCases = {
  text: {
    input: { multiline: true, value: "Company\nOffice" },
    check(form) {
      const text = form.getTextField("Company");
      expect(text.isMultiline()).toBe(true);
      expect(text.getText()).toBe("Company\nOffice");
    },
  },
  checkbox: {
    input: { checked: true, width: 18, height: 18 },
    check(form) {
      expect(form.getCheckBox("Company").isChecked()).toBe(true);
    },
  },
  radio: {
    input: { radioGroup: 2, checked: true, width: 16, height: 16 },
    check(form) {
      expect(form.getRadioGroup("Group 2").getSelected()).toBe("Company");
    },
  },
  dropdown: {
    input: { optionList: ["Office", "Branch"], value: "Branch" },
    check(form) {
      const dropdown = form.getDropdown("Company");
      expect(dropdown.getOptions()).toEqual(["Office", "Branch"]);
      expect(dropdown.getSelected()).toEqual(["Branch"]);
    },
  },
  date: {
    input: { dateFormat: "DD.MM.YYYY", value: "31.12.2026" },
    check(form) {
      const date = form.getTextField("Company");
      const actions = date.acroField.dict.lookup(PDFName.of("AA"), PDFDict);
      const script = (key: string) => actions.lookup(PDFName.of(key), PDFDict).lookup(PDFName.of("JS"), PDFString).decodeText();

      expect(date.getText()).toBe("31.12.2026");
      expect(script("F")).toBe('AFDate_FormatEx("dd.mm.yyyy");');
      expect(script("K")).toBe('AFDate_KeystrokeEx("dd.mm.yyyy");');
    },
  },
  signature: {
    input: { signature: null },
    check(form) {
      const signature = form.getField("Company");
      expect(signature).toBeInstanceOf(PDFSignature);
      expect(signature.acroField.dict.get(PDFName.of("V"))).toBeUndefined();
    },
  },
} satisfies Record<FormFieldKind, FieldCase>;

function box(x: number, y: number, width: number, height: number) {
  return { x: expect.closeTo(x), y: expect.closeTo(y), width: expect.closeTo(width), height: expect.closeTo(height) };
}

it.each(Object.entries(fieldCases))("exports a required %s field with its state in the box where it was placed", async (kind, { input, check }) => {
  const mark = { ...field, ...input, type: "form-field" as const, fieldKind: kind as FormFieldKind };
  const file = await exportMark(mark);
  const form = file.getForm();
  const exported = form.getField(kind === "radio" ? "Group 2" : "Company");
  const [widget] = exported.acroField.getWidgets();

  expect(exported.isRequired()).toBe(true);
  expect(widget?.getRectangle()).toEqual(box(position.x, pageHeight - position.y - mark.height, mark.width, mark.height));
  check(form);
});

it("exports a text field turned clockwise about its centre", async () => {
  const file = await exportMark({ ...field, type: "form-field", fieldKind: "text", rotation: 90 });
  const [widget] = file.getForm().getTextField("Company").acroField.getWidgets();

  expect(widget?.getAppearanceCharacteristics()?.getRotation()).toBe(270);
  expect(widget?.getRectangle()).toEqual(box(120, 555, 40, 160));
});
