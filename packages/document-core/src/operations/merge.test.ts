import { expect, it } from "vitest";
import { createFakePageEngine, fakePdfBytes } from "../testing/fake-page-engine";
import { createMergedFileName, mergeDocuments } from "./merge";

it("names the result after the first file", () => {
  expect(createMergedFileName("contract.pdf")).toBe("contract-merged.pdf");
  expect(createMergedFileName(undefined)).toBe("merged.pdf");
});

it("asks the engine to join every file in list order", async () => {
  const engine = createFakePageEngine();

  const merged = await mergeDocuments(engine, [
    { name: "first.pdf", bytes: fakePdfBytes(["a", "b"]) },
    { name: "second.pdf", bytes: fakePdfBytes(["c"]) },
  ]);

  expect(merged.name).toBe("first-merged.pdf");
  expect(engine.readPages(merged.bytes)).toEqual(["a", "b", "c"]);
});
