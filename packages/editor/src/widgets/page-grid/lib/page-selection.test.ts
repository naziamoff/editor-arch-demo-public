import { describe, expect, it } from "vitest";
import { EMPTY_PAGE_SELECTION, pickPage, selectAllPages, selectedPagesOf, selectOnly } from "./page-selection";

const order = ["p1", "p2", "p3", "p4", "p5"];

describe("page selection", () => {
  it("takes one page on a plain click, dropping the rest", () => {
    expect(pickPage({ pageIdList: ["p1", "p2"], anchorPageId: "p1" }, "p4", order, "only")).toEqual(selectOnly("p4"));
  });

  it("adds a page with ⌘ or the checkbox, and takes it away the second time", () => {
    const added = pickPage(selectOnly("p1"), "p3", order, "toggle");

    expect(added.pageIdList).toEqual(["p1", "p3"]);
    expect(pickPage(added, "p1", order, "toggle").pageIdList).toEqual(["p3"]);
  });

  it("takes the range from the last picked page with Shift, either way", () => {
    expect(pickPage(selectOnly("p2"), "p4", order, "range").pageIdList).toEqual(["p2", "p3", "p4"]);
    expect(pickPage(selectOnly("p4"), "p1", order, "range").pageIdList).toEqual(["p1", "p2", "p3", "p4"]);
  });

  it("keeps the range's start, so a second Shift-click redraws the range from it", () => {
    const range = pickPage(selectOnly("p3"), "p5", order, "range");

    expect(pickPage(range, "p1", order, "range").pageIdList).toEqual(["p1", "p2", "p3"]);
  });

  it("takes a plain page on Shift when there is nothing to start a range from", () => {
    expect(pickPage(EMPTY_PAGE_SELECTION, "p2", order, "range")).toEqual(selectOnly("p2"));
  });

  it("selects every page", () => {
    expect(selectAllPages(order).pageIdList).toEqual(order);
  });

  it("reads the selection in document order, without pages the document no longer has", () => {
    expect(selectedPagesOf({ pageIdList: ["p4", "p9", "p1"], anchorPageId: "p4" }, order)).toEqual(["p1", "p4"]);
  });
});
