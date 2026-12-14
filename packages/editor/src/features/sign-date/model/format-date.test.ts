import { expect, it } from "vitest";
import { formatDate } from "./format-date";

const date = new Date(2026, 11, 2);

it("writes the date in each format", () => {
  expect(formatDate(date, "dd.MM.yyyy", "uk")).toBe("02.12.2026");
  expect(formatDate(date, "yyyy-MM-dd", "en")).toBe("2026-12-02");
});

it("spells the month in the editor's language, in the form it takes after a day", () => {
  expect(formatDate(date, "d MMMM yyyy", "uk")).toBe("2 грудня 2026");
  expect(formatDate(date, "d MMMM yyyy", "en")).toBe("2 December 2026");
});
