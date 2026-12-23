import { describe, expect, it } from "vitest";
import { addDays, addMonths, monthGrid } from "./calendar-month";

describe("monthGrid", () => {
  it("fills whole weeks from the week's first day", () => {
    // December 2026 starts on a Tuesday.
    const fromSunday = monthGrid(2026, 12, 0);
    const fromMonday = monthGrid(2026, 12, 1);

    expect(fromSunday[0]).toEqual({ year: 2026, month: 11, day: 29 });
    expect(fromSunday).toHaveLength(35);
    expect(fromMonday[0]).toEqual({ year: 2026, month: 11, day: 30 });
    expect(fromMonday.at(-1)).toEqual({ year: 2027, month: 1, day: 3 });
  });
});

describe("addDays and addMonths", () => {
  it("cross months and years", () => {
    expect(addDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({ year: 2027, month: 1, day: 1 });
    expect(addDays({ year: 2027, month: 3, day: 1 }, -1)).toEqual({ year: 2027, month: 2, day: 28 });
    expect(addMonths({ year: 2026, month: 12, day: 31 }, 1)).toEqual({ year: 2027, month: 1, day: 1 });
  });
});
