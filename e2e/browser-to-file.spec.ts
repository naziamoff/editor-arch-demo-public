import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { extractText } from "@editor/engine-pdflib/testing/extract-text";
import { readPaintedPath } from "@editor/sdk/testing/read-painted-path";
import { LOCKED_PDF_PASSWORD, LOCKED_PDF_PATH, SAMPLE_PDF_PATH } from "./fixture-files";
import { expect, test } from "./host-page";

// One test per path from an action in the browser to the file. What each feature writes, in all its variants, is
// tested in Node (packages/sdk/src/export-every-kind.test.ts); here it is the browser's part: the build, the pdf.js
// worker, the host page, the file picker, the download, clicks and drags.

const PAGE_COUNT = 3;

test("a file opened from disk shows its pages and exports with as many", async ({ host }) => {
  const source = await PDFDocument.load(await readFile(SAMPLE_PDF_PATH));

  await host.mountWithFile(SAMPLE_PDF_PATH);
  await host.expectPagesPainted(source.getPageCount());

  const exported = await PDFDocument.load(await host.exportFile());

  expect(exported.getPageCount()).toBe(source.getPageCount());
});

test("text of the file changed on the page is changed in the export, and the old text is gone", async ({ host }) => {
  await host.mountWithFile(SAMPLE_PDF_PATH);
  await host.expectPagesPainted(PAGE_COUNT);

  await host.objectsOn("page-1").first().click();

  const input = host.container.getByLabel("New text");

  await expect(input).toHaveValue("Sample page 1");
  await input.fill("Invoice for blue-tenant");
  await input.press("Enter");
  await expect(host.event("pdf_text_edited")).toHaveCount(1);

  const text = await extractText(await host.exportFile());

  expect(text).toContain("Invoice for blue-tenant");
  expect(text).not.toContain("Sample page 1");
});

test("a shape dragged on the page is a path at the same place in the export", async ({ host }) => {
  const from = { x: 100, y: 200 };
  const to = { x: 260, y: 300 };
  const tolerance = 3;
  const [width, height] = [420, 594];
  // A blank page, so the shape is the only path in the export.
  const blank = await PDFDocument.create();

  blank.addPage([width, height]);
  await host.mountWithFile({ name: "blank.pdf", mimeType: "application/pdf", buffer: Buffer.from(await blank.save()) });
  await host.expectPagesPainted(1);

  await host.container.getByRole("button", { name: "Shapes", exact: true }).click();

  const layer = host.pageById("page-1").locator('[data-layer="shapes"]');

  await expect(layer).toBeVisible();

  const box = await layer.boundingBox();

  if (box === null) throw new Error("the shapes layer has no box");

  const scale = box.width / width;
  const { mouse } = host.page;

  await mouse.move(box.x + from.x * scale, box.y + from.y * scale);
  await mouse.down();
  await mouse.move(box.x + to.x * scale, box.y + to.y * scale, { steps: 5 });
  await mouse.up();
  await expect(host.objectsOn("page-1")).toHaveCount(1);

  const exported = await PDFDocument.load(await host.exportFile());
  const { bounds } = readPaintedPath(exported.getPage(0));

  // The file measures y from the bottom of the page.
  expect(Math.abs(bounds.x - from.x)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(bounds.y - (height - to.y))).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(bounds.width - (to.x - from.x))).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(bounds.height - (to.y - from.y))).toBeLessThanOrEqual(tolerance);
});

test("a form field added to the page and filled in is in the export's form with its value", async ({ host }) => {
  await host.mountWithFile(SAMPLE_PDF_PATH);
  await host.expectPagesPainted(PAGE_COUNT);

  await host.container.locator('[data-functional="fields"]').click();
  await host.container.getByRole("button", { name: "Add fields", exact: true }).click();
  await host.container.getByRole("button", { name: "Add a Text field", exact: true }).click();
  await host.pageById("page-1").locator('[data-layer="add-fields"]').click();

  const field = host.pageById("page-1").locator('[data-object-type="form-field"]');

  await expect(field).toHaveCount(1);

  await host.container.getByRole("button", { name: "Fill in", exact: true }).click();

  const input = host.pageById("page-1").getByRole("textbox", { name: "Text 1", exact: true });

  await input.fill("blue-tenant");
  await input.press("Enter");
  await expect(field.locator('[data-filled="true"]')).toHaveCount(1);

  const form = (await PDFDocument.load(await host.exportFile())).getForm();

  expect(form.getFields().map((exportedField) => exportedField.getName())).toEqual(["Text 1"]);
  expect(form.getTextField("Text 1").getText()).toBe("blue-tenant");
});

test("a page turned and another deleted leave the export with the rest in order, the turned one turned", async ({ host }) => {
  await host.mountWithFile(SAMPLE_PDF_PATH);
  await host.expectPagesPainted(PAGE_COUNT);

  await host.container.locator('[data-functional="organize"]').click();

  const bar = host.container.getByLabel("Page actions", { exact: true });
  const cards = host.container.locator("[data-page-card-id]");

  await host.container.getByRole("button", { name: "Page 3", exact: true }).click();
  await bar.getByRole("button", { name: "Rotate", exact: true }).click();
  await host.container.getByRole("button", { name: "Page 2", exact: true }).click();
  await bar.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(cards).toHaveCount(PAGE_COUNT - 1);

  const bytes = await host.exportFile();
  const exported = await PDFDocument.load(bytes);

  expect(exported.getPages().map((page) => page.getRotation().angle)).toEqual([0, 90]);
  expect(await extractText(bytes, 1)).toContain("Sample page 1");
  expect(await extractText(bytes, 2)).toContain("Sample page 3");
});

test("a file locked with a password shows its pages once the password is typed", async ({ host }) => {
  await host.mountWithFile(LOCKED_PDF_PATH);

  const input = host.container.getByLabel("Enter the password to open it");

  await expect(input).toBeVisible();
  await expect(host.pages).toHaveCount(0);

  await input.fill(LOCKED_PDF_PASSWORD);
  await host.container.getByRole("button", { name: "Unlock", exact: true }).click();

  await host.expectPagesPainted(PAGE_COUNT);
});
