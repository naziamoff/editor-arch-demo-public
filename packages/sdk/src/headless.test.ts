import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { EditorError, headlessExecutor } from "./headless";

const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../apps/host/public/sample.pdf", import.meta.url));

function loadSampleFile(): File {
  const bytes = readFileSync(SAMPLE_PDF_PATH);

  return new File([bytes], "sample.pdf", { type: "application/pdf" });
}

it("splits a PDF into independent parts without a browser", async () => {
  const file = loadSampleFile();

  const partList = await headlessExecutor.split(file, [
    { from: 1, to: 1 },
    { from: 2, to: 2 },
  ]);

  expect(partList).toHaveLength(2);
  expect(partList.map((part) => part.name)).toEqual(["sample-part-1.pdf", "sample-part-2.pdf"]);

  for (const part of partList) {
    const buffer = await part.arrayBuffer();

    expect(buffer.byteLength).toBeGreaterThan(0);
    expect(new Uint8Array(buffer, 0, 4)).toEqual(new Uint8Array([0x25, 0x50, 0x44, 0x46]));
  }
});

it("merges several PDFs into one without a browser", async () => {
  const file = loadSampleFile();
  const partList = await headlessExecutor.split(file, [
    { from: 1, to: 1 },
    { from: 2, to: 2 },
  ]);

  const merged = await headlessExecutor.merge(partList);
  const buffer = await merged.arrayBuffer();

  expect(buffer.byteLength).toBeGreaterThan(0);
  expect(new Uint8Array(buffer, 0, 4)).toEqual(new Uint8Array([0x25, 0x50, 0x44, 0x46]));
});

async function failureOf(call: Promise<unknown>): Promise<EditorError> {
  const error: unknown = await call.then(
    () => undefined,
    (rejection: unknown) => rejection,
  );

  // The host reads the failure straight off the rejection: nothing of ours to call first.
  expect(error).toBeInstanceOf(EditorError);

  return error as EditorError;
}

it("rejects bytes that are not a PDF with the engine's code, pdf-lib's words under it", async () => {
  const notPdf = new File([new Uint8Array([1, 2, 3])], "notes.pdf", { type: "application/pdf" });

  const failure = await failureOf(headlessExecutor.split(notPdf, [{ from: 1, to: 1 }]));

  expect(failure).toMatchObject({ code: "invalid-pdf", facts: { byteLength: 3 } });
  expect(failure.chain).toMatchObject([
    { origin: "ours", layer: "engine", code: "invalid-pdf" },
    { origin: "foreign", message: expect.stringContaining("No PDF header found") },
  ]);
});

it("says which file of a merge could not be opened", async () => {
  const notPdf = new File([new Uint8Array([1, 2, 3])], "notes.pdf", { type: "application/pdf" });

  const failure = await failureOf(headlessExecutor.merge([loadSampleFile(), notPdf]));

  expect(failure).toMatchObject({ code: "invalid-pdf", facts: { fileIndex: 1, byteLength: 3 } });
});

it("refuses a range past the end of the file instead of returning an empty part", async () => {
  const failure = await failureOf(headlessExecutor.split(loadSampleFile(), [{ from: 50, to: 60 }]));

  expect(failure).toMatchObject({ code: "page-range-empty", facts: { partIndex: 0, from: 50, to: 60 } });
});
