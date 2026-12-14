import { expect, it } from "vitest";
import type { PageObject } from "@editor/document/model/primitive";
import { orderPageObjectList } from "./order-page-object-list";

/** Text above marks, as the app's registry sets it. */
const layerOf = (pageObject: PageObject) => (pageObject.type === "text" ? 1 : 0);

it("draws highlights under text so the text stays clickable", () => {
  const objectList: PageObject[] = [
    { id: "object-1", type: "text", position: { x: 0, y: 0 }, text: "Hello", fontSize: 16 },
    { id: "object-2", type: "highlight", position: { x: 0, y: 0 }, width: 10, height: 10, color: "#ffe066" },
  ];

  expect(orderPageObjectList(objectList, layerOf).map((pageObject) => pageObject.id)).toEqual(["object-2", "object-1"]);
});

it("keeps marks in the document's order, so the latest one is on top", () => {
  const objectList: PageObject[] = [
    { id: "ink-1", type: "ink", position: { x: 0, y: 0 }, brush: "pen", pointList: [], color: "#000000", width: 3, opacity: 100 },
    { id: "text-1", type: "text", position: { x: 0, y: 0 }, text: "Hello", fontSize: 16 },
    { id: "highlight-1", type: "highlight", position: { x: 0, y: 0 }, width: 10, height: 10, color: "#ffe066" },
  ];

  expect(orderPageObjectList(objectList, layerOf).map((pageObject) => pageObject.id)).toEqual(["ink-1", "highlight-1", "text-1"]);
});
