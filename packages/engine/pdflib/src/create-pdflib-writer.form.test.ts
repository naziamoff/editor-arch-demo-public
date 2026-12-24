import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDict, PDFDocument, PDFHexString, PDFName, PDFSignature, PDFString, PDFTextField } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { CheckBoxFormField, DateFormField, DropdownFormField, RadioButtonFormField, SignatureFormField, TextFormField } from "@editor/engine-contract/document-writer";
import { openPdflibWriter } from "./create-pdflib-writer";

const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../../apps/host/public/sample.pdf", import.meta.url));

const companyField: TextFormField = { kind: "text", name: "Company", x: 60, y: 555, width: 228, height: 21, required: true, fontSize: null, hint: "", multiline: false, value: "" };

function loadSampleBytes(): Uint8Array {
  return new Uint8Array(readFileSync(SAMPLE_PDF_PATH));
}

async function readForm(bytes: Uint8Array) {
  const document = await PDFDocument.load(bytes);

  return { document, form: document.getForm() };
}

describe("form fields on export", () => {
  it("become fields of the file's own form, in their box on their page", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const { document, form } = await readForm(await writer.save({}, { "page-1": [companyField] }));
    const field = form.getField("Company");
    const [widget] = field.acroField.getWidgets();
    const page = document.getPages()[0];

    expect(field).toBeInstanceOf(PDFTextField);
    expect(field.isRequired()).toBe(true);
    expect(page?.node.Annots()?.size()).toBeGreaterThan(0);

    const crop = page?.getCropBox() ?? { x: 0, y: 0, width: 0, height: 0 };

    // View space has y down from the top; the PDF's user space has it up from the bottom.
    expect(widget?.getRectangle()).toEqual({ x: crop.x + 60, y: crop.y + crop.height - 555 - 21, width: 228, height: 21 });
  });

  it("stand turned as they were placed: the box they take on the page, and the turn in /MK /R", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    // Put upright on a page turned 90°: turned back 270° on the page, about the box's centre.
    const upright: TextFormField = { ...companyField, rotation: 270 };
    const signHere: SignatureFormField = { kind: "signature", name: "Sign", x: 60, y: 300, width: 150, height: 33, required: false, hint: "", rotation: 90 };
    const { document, form } = await readForm(await writer.save({}, { "page-1": [upright, signHere] }));
    const crop = document.getPages()[0]?.getCropBox() ?? { x: 0, y: 0, width: 0, height: 0 };
    const rotationOf = (widget: { dict: PDFDict }) => widget.dict.lookupMaybe(PDFName.of("MK"), PDFDict)?.get(PDFName.of("R"))?.toString();
    const [textWidget] = form.getField("Company").acroField.getWidgets();
    const [signWidget] = form.getField("Sign").acroField.getWidgets();

    // The sides swap about the centre (174, 565.5): 21 wide and 228 tall.
    expect(textWidget?.getRectangle()).toEqual({ x: crop.x + 163.5, y: crop.y + crop.height - 451.5 - 228, width: 21, height: 228 });
    // Anticlockwise, as the PDF counts it.
    expect(rotationOf(textWidget as { dict: PDFDict })).toBe("90");
    expect(signWidget?.getRectangle()).toEqual({ x: crop.x + 118.5, y: crop.y + crop.height - 241.5 - 150, width: 33, height: 150 });
    expect(rotationOf(signWidget as { dict: PDFDict })).toBe("270");
  });

  it("carry their font size, or leave it to the viewer when it is Auto", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const sizedField: TextFormField = { ...companyField, name: "Sized", fontSize: 14 };
    const { form } = await readForm(await writer.save({}, { "page-1": [companyField, sizedField] }));

    expect(form.getTextField("Sized").acroField.getDefaultAppearance()).toMatch(/ 14 Tf/);
    // 0 asks the viewer to fit the text to the box.
    const autoField = form.getTextField("Company").acroField;

    expect(autoField.getDefaultAppearance()).toMatch(/\/\S+ 0 Tf/);
    // A widget without an appearance string of its own takes the field's.
    for (const widget of autoField.getWidgets()) {
      expect(widget.getDefaultAppearance() ?? "/Helv 0 Tf").toMatch(/\/\S+ 0 Tf/);
    }
  });

  it("carry their hint as the tooltip and let the text run over lines when asked", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const noteField: TextFormField = { ...companyField, name: "Note", hint: "Як до вас звертатися", multiline: true };
    const { form } = await readForm(await writer.save({}, { "page-1": [companyField, noteField] }));
    const note = form.getTextField("Note");

    expect(note.isMultiline()).toBe(true);
    expect(note.acroField.dict.lookup(PDFName.of("TU"), PDFHexString).decodeText()).toBe("Як до вас звертатися");
    expect(form.getTextField("Company").isMultiline()).toBe(false);
    expect(form.getTextField("Company").acroField.dict.has(PDFName.of("TU"))).toBe(false);
  });

  it("make a checkbox a checkbox of the form, unticked, in its box", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const agree: CheckBoxFormField = { kind: "checkbox", name: "Agree", x: 60, y: 600, width: 14, height: 14, required: true, hint: "", checked: false };
    const { document, form } = await readForm(await writer.save({}, { "page-1": [agree] }));
    const checkBox = form.getCheckBox("Agree");
    const crop = document.getPages()[0]?.getCropBox() ?? { x: 0, y: 0, width: 0, height: 0 };

    expect(checkBox.isChecked()).toBe(false);
    expect(checkBox.isRequired()).toBe(true);
    expect(checkBox.acroField.getWidgets()[0]?.getRectangle()).toEqual({ x: crop.x + 60, y: crop.y + crop.height - 600 - 14, width: 14, height: 14 });
  });

  it("make the buttons of a radio group the options of one field, across pages", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const button = (option: string, y: number): RadioButtonFormField => ({ kind: "radio", name: "Group 1", option, x: 60, y, width: 14, height: 14, required: true, hint: "", checked: false });
    const { form } = await readForm(await writer.save({}, { "page-1": [button("Yes", 600), button("No", 620)], "page-2": [button("Maybe", 100)] }));
    const group = form.getRadioGroup("Group 1");

    expect(group.getOptions()).toEqual(["Yes", "No", "Maybe"]);
    expect(group.getSelected()).toBeUndefined();
    expect(group.isRequired()).toBe(true);
    expect(form.getFields()).toHaveLength(1);
  });

  it("make a dropdown a dropdown of the form, with its options and nothing picked", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const country: DropdownFormField = { kind: "dropdown", name: "Country", x: 60, y: 640, width: 150, height: 21, required: false, hint: "Where you live", fontSize: null, optionList: ["Denmark", "Norway"], value: "" };
    const sized: DropdownFormField = { ...country, name: "Sized", fontSize: 11 };
    const { form } = await readForm(await writer.save({}, { "page-1": [country, sized] }));
    const dropdown = form.getDropdown("Country");

    expect(dropdown.getOptions()).toEqual(["Denmark", "Norway"]);
    expect(dropdown.getSelected()).toEqual([]);
    expect(dropdown.acroField.getDefaultAppearance()).toMatch(/\/\S+ 0 Tf/);
    expect(form.getDropdown("Sized").acroField.getDefaultAppearance()).toMatch(/ 11 Tf/);
  });

  it("make a date field a text field that takes and writes a date in its format", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const due: DateFormField = { kind: "date", name: "Due", x: 60, y: 680, width: 105, height: 21, required: false, hint: "", fontSize: null, dateFormat: "DD.MM.YYYY", value: "" };
    const { form } = await readForm(await writer.save({}, { "page-1": [due] }));
    const actions = form.getTextField("Due").acroField.dict.lookup(PDFName.of("AA"), PDFDict);
    const scriptOf = (key: string) => actions.lookup(PDFName.of(key), PDFDict).lookup(PDFName.of("JS"), PDFString).decodeText();

    expect(scriptOf("F")).toBe('AFDate_FormatEx("dd.mm.yyyy");');
    expect(scriptOf("K")).toBe('AFDate_KeystrokeEx("dd.mm.yyyy");');
    expect(form.getTextField("Due").acroField.getDefaultAppearance()).toMatch(/\/\S+ 0 Tf/);
  });

  it("make a signature field a place to sign, framed and on its page", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const sign: SignatureFormField = { kind: "signature", name: "Client signature", x: 300, y: 600, width: 150, height: 33, required: true, hint: "" };
    const saved = await writer.save({}, { "page-2": [sign] });
    const { document, form } = await readForm(saved);
    const field = form.getField("Client signature");
    const [widget] = field.acroField.getWidgets();
    const crop = document.getPages()[1]?.getCropBox() ?? { x: 0, y: 0, width: 0, height: 0 };

    expect(field).toBeInstanceOf(PDFSignature);
    expect(field.isRequired()).toBe(true);
    expect(widget?.getRectangle()).toEqual({ x: crop.x + 300, y: crop.y + crop.height - 600 - 33, width: 150, height: 33 });
    expect(widget?.getNormalAppearance()).toBeDefined();
    expect(document.getPages()[1]?.node.Annots()?.size()).toBe(1);
  });

  it("carry what was filled in: text, a date, the picked option, a tick and the picked button", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const button = (option: string, y: number, checked: boolean): RadioButtonFormField => ({ kind: "radio", name: "Pay", option, x: 60, y, width: 14, height: 14, required: false, hint: "", checked });
    const { form } = await readForm(
      await writer.save({}, {
        "page-1": [
          { ...companyField, value: "Ferrow Coffee" },
          { kind: "date", name: "Due", x: 60, y: 600, width: 105, height: 21, required: false, hint: "", fontSize: null, dateFormat: "MM/DD/YYYY", value: "12/31/2026" },
          { kind: "dropdown", name: "Country", x: 60, y: 640, width: 150, height: 21, required: false, hint: "", fontSize: 11, optionList: ["Denmark", "Norway"], value: "Norway" },
          { kind: "checkbox", name: "Copy", x: 60, y: 680, width: 14, height: 14, required: false, hint: "", checked: true },
          button("Card", 700, false),
          button("Bank", 720, true),
        ],
      }),
    );

    expect(form.getTextField("Company").getText()).toBe("Ferrow Coffee");
    expect(form.getTextField("Due").getText()).toBe("12/31/2026");
    expect(form.getDropdown("Country").getSelected()).toEqual(["Norway"]);
    expect(form.getCheckBox("Copy").isChecked()).toBe(true);
    expect(form.getRadioGroup("Pay").getSelected()).toBe("Bank");
  });

  it("leave the live document without a form, so the next export starts clean", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });

    await writer.save({}, { "page-1": [companyField] });

    const { form } = await readForm(await writer.save({}, {}));

    expect(form.getFields()).toEqual([]);
  });

  it("never take the name of a field the file already has", async () => {
    const withForm = await PDFDocument.load(loadSampleBytes());

    withForm.getForm().createTextField("Company").addToPage(withForm.getPages()[0]!, { x: 10, y: 10, width: 50, height: 20 });

    const writer = await openPdflibWriter({ bytes: await withForm.save() });
    const { form } = await readForm(await writer.save({}, { "page-1": [companyField] }));

    expect(form.getFields().map((field) => field.getName()).sort()).toEqual(["Company", "Company 2"]);
  });
});
