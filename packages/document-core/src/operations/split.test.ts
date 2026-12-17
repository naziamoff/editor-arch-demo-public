import { expect, it } from "vitest";
import { createFakePageEngine, fakePdfBytes } from "../testing/fake-page-engine";
import { createPartFileName, splitDocument, toPageIndexList } from "./split";

it("names parts after the source file", () => {
  expect(createPartFileName("contract.pdf", 1)).toBe("contract-part-2.pdf");
});

it("turns a one-based page range into zero-based page indexes", () => {
  expect(toPageIndexList({ from: 2, to: 3 })).toEqual([1, 2]);
});

it("asks the engine for the pages of each range and names each part", async () => {
  const engine = createFakePageEngine();
  const file = { name: "contract.pdf", bytes: fakePdfBytes(["a", "b", "c"]) };

  const partList = await splitDocument(engine, file, [
    { from: 1, to: 1 },
    { from: 2, to: 3 },
  ]);

  expect(partList.map((part) => part.name)).toEqual(["contract-part-1.pdf", "contract-part-2.pdf"]);
  expect(partList.map((part) => engine.readPages(part.bytes))).toEqual([["a"], ["b", "c"]]);
});

it("leaves pages outside the document out of the part", async () => {
  const engine = createFakePageEngine();
  const file = { name: "contract.pdf", bytes: fakePdfBytes(["a", "b"]) };

  const [part] = await splitDocument(engine, file, [{ from: 2, to: 5 }]);

  expect(part && engine.readPages(part.bytes)).toEqual(["b"]);
});

it("refuses a range with no page of the document in it, saying which part and why", async () => {
  const engine = createFakePageEngine();
  const file = { name: "contract.pdf", bytes: fakePdfBytes(["a"]) };

  await expect(
    splitDocument(engine, file, [
      { from: 1, to: 1 },
      { from: 2, to: 3 },
    ]),
  ).rejects.toMatchObject({
    fault: { layer: "document", code: "page-range-empty", facts: { partIndex: 1, from: 2, to: 3, pageCount: 1 } },
  });
});
