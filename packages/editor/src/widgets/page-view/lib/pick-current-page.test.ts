import { expect, it } from "vitest";
import { pickCurrentPage } from "./pick-current-page";

const pageIdList = ["page-1", "page-2", "page-3"];

it("picks the page that takes up most of the view", () => {
  expect(pickCurrentPage(pageIdList, new Map([["page-1", 0.2], ["page-2", 0.7]]))).toBe("page-2");
});

it("keeps the earlier page on a tie", () => {
  expect(pickCurrentPage(pageIdList, new Map([["page-2", 0.5], ["page-3", 0.5]]))).toBe("page-2");
});

it("finds no page when none is in view", () => {
  expect(pickCurrentPage(pageIdList, new Map([["page-1", 0]]))).toBeNull();
});
