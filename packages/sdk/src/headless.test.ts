import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { headlessExecutor } from "./headless";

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
