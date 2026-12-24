import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import type { FillRectPaint, TextFormField } from "@editor/engine-contract/document-writer";
import { openPdflibWriter } from "./create-pdflib-writer";

const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../../apps/host/public/sample.pdf", import.meta.url));

const companyField: TextFormField = { kind: "text", name: "Company", x: 60, y: 555, width: 228, height: 21, required: false, fontSize: null, hint: "", multiline: false, value: "Acme Ltd" };
const box: FillRectPaint = { kind: "fill-rect", x: 40, y: 40, width: 80, height: 20, color: { r: 1, g: 0.9, b: 0.2 }, opacity: 1 };

function loadSampleBytes(): Uint8Array {
  return new Uint8Array(readFileSync(SAMPLE_PDF_PATH));
}

/** Opens the export as the editor's reader would; rejects with pdf.js's PasswordException when it is locked. */
async function openExport(bytes: Uint8Array, password?: string) {
  const document = await getDocument({ data: bytes.slice(), password, useSystemFonts: false, isEvalSupported: false }).promise;

  try {
    const page = await document.getPage(1);

    return {
      pageCount: document.numPages,
      fieldValue: (await page.getAnnotations()).find((annotation) => annotation.fieldName === "Company")?.fieldValue,
    };
  } finally {
    await document.destroy();
  }
}

describe("a password on export", () => {
  it("locks the file: it opens only with the password, with its paint and form fields in it", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const saved = await writer.save({ "page-1": [box] }, { "page-1": [companyField] }, undefined, "open sesame");

    await expect(openExport(saved)).rejects.toMatchObject({ name: "PasswordException" });
    expect(await openExport(saved, "open sesame")).toMatchObject({ fieldValue: "Acme Ltd" });
  });

  it("leaves the live document open: the next export without a password needs none", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const bytesBefore = writer.getBytes();

    await writer.save({}, {}, undefined, "open sesame");

    expect(writer.getBytes()).toBe(bytesBefore);
    expect(await openExport(await writer.save({}, {}))).toMatchObject({ pageCount: expect.any(Number) });
  });
});
