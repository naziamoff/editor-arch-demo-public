/** A day on the calendar: month 1 is January. */
export interface Day {
  year: number;
  month: number;
  day: number;
}

export const isSameDay = (a: Day | null, b: Day | null) => a !== null && b !== null && a.year === b.year && a.month === b.month && a.day === b.day;

/** The day `by` days after `from` (before, when negative), across months and years. */
export function addDays(from: Day, by: number): Day {
  const date = new Date(Date.UTC(from.year, from.month - 1, from.day + by));

  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** The first day of the month `by` months after the one `from` is in. */
export function addMonths(from: Day, by: number): Day {
  const date = new Date(Date.UTC(from.year, from.month - 1 + by, 1));

  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: 1 };
}

/**
 * The days a month shows, whole weeks of them: the month's own, and the ends of the months around it that fill its
 * first and last week. `firstWeekday` is 0 for weeks from Sunday, 1 for weeks from Monday.
 */
export function monthGrid(year: number, month: number, firstWeekday: number): Day[] {
  const first = { year, month, day: 1 };
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() - firstWeekday + 7) % 7;
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cellCount = Math.ceil((lead + dayCount) / 7) * 7;

  return Array.from({ length: cellCount }, (_, index) => addDays(first, index - lead));
}
