import { describe, expect, it } from "vitest";
import { DATE_FORMAT_LIST, formatDate } from "./date-format";

describe("formatDate", () => {
  it("writes a day in each format", () => {
    expect(DATE_FORMAT_LIST.map((format) => formatDate({ year: 2026, month: 12, day: 31 }, format))).toEqual([
      "December 31, 2026",
      "Dec 31, 2026",
      "12/31/2026",
      "31.12.2026",
      "2026-12-31",
    ]);
  });

  it("pads the day and the month only where the format has two digits", () => {
    expect(formatDate({ year: 2027, month: 3, day: 5 }, "Mon D, YYYY")).toBe("Mar 5, 2027");
    expect(formatDate({ year: 2027, month: 3, day: 5 }, "DD.MM.YYYY")).toBe("05.03.2027");
  });
});
