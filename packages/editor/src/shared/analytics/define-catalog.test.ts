import { expect, it } from "vitest";
import { defineCatalog, toEventCatalogEntryList, toEventNames } from "./define-catalog";

const catalog = defineCatalog({
  text: { added: { when: "текст додано", payload: { pageIndex: "number" } } },
  zoom: { changed: { when: "масштаб змінено", payload: { direction: ["in", "out"] } } },
});

it("names every event by subject and event, in the catalog's shape", () => {
  expect(toEventNames(catalog)).toEqual({ text: { added: "text.added" }, zoom: { changed: "zoom.changed" } });
});

it("lists every event under its full name, with its description and fields", () => {
  expect(toEventCatalogEntryList(catalog)).toEqual([
    { name: "text.added", when: "текст додано", payload: { pageIndex: "number" } },
    { name: "zoom.changed", when: "масштаб змінено", payload: { direction: ["in", "out"] } },
  ]);
});
