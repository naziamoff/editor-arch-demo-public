import { describe, expect, it } from "vitest";
import { DATE_FORMAT_LIST, formatDate, parseDate } from "./date-format";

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

describe("parseDate", () => {
  it("reads a day as its format writes it, and back", () => {
    const day = { year: 2026, month: 12, day: 31 };

    for (const format of DATE_FORMAT_LIST) expect(parseDate(formatDate(day, format), format)).toEqual(day);
  });

  it("is lenient about separators, padding, the month's short name and a two-digit year", () => {
    expect(parseDate("3-5-27", "MM/DD/YYYY")).toEqual({ year: 2027, month: 3, day: 5 });
    expect(parseDate("5/3/2027", "DD.MM.YYYY")).toEqual({ year: 2027, month: 3, day: 5 });
    expect(parseDate("march 5 2027", "Month D, YYYY")).toEqual({ year: 2027, month: 3, day: 5 });
    expect(parseDate("03/05/2027", "Mon D, YYYY")).toEqual({ year: 2027, month: 3, day: 5 });
  });

  it("takes no day that does not exist, and nothing that is not a date", () => {
    expect(parseDate("02/30/2027", "MM/DD/YYYY")).toBeNull();
    expect(parseDate("13/01/2027", "MM/DD/YYYY")).toBeNull();
    expect(parseDate("tomorrow", "YYYY-MM-DD")).toBeNull();
    expect(parseDate("12/31", "MM/DD/YYYY")).toBeNull();
  });
});
