import type { DateFormat } from "@editor/document/model/primitive";

/** The formats a date field offers, in the order its settings list them. */
export const DATE_FORMAT_LIST: readonly DateFormat[] = ["Month D, YYYY", "Mon D, YYYY", "MM/DD/YYYY", "DD.MM.YYYY", "YYYY-MM-DD"];

/** What a new date field writes. */
export const DEFAULT_DATE_FORMAT: DateFormat = "MM/DD/YYYY";

/** A day on the calendar, without a time or a time zone: month 1 is January. */
export interface CalendarDay {
  year: number;
  month: number;
  day: number;
}

/**
 * Month names as the file has them. A date field's value is the file's data, and the viewers that check a typed
 * date read English month names, so they stay in English whatever the editor shows.
 */
const MONTH_NAME_LIST = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const twoDigits = (value: number) => String(value).padStart(2, "0");

/** `day` written in `format`: "December 31, 2026", "Dec 31, 2026", "12/31/2026", "31.12.2026" or "2026-12-31". */
export function formatDate({ year, month, day }: CalendarDay, format: DateFormat): string {
  const monthName = MONTH_NAME_LIST[month - 1] ?? "";

  switch (format) {
    case "Month D, YYYY":
      return `${monthName} ${day}, ${year}`;
    case "Mon D, YYYY":
      return `${monthName.slice(0, 3)} ${day}, ${year}`;
    case "MM/DD/YYYY":
      return `${twoDigits(month)}/${twoDigits(day)}/${year}`;
    case "DD.MM.YYYY":
      return `${twoDigits(day)}.${twoDigits(month)}.${year}`;
    case "YYYY-MM-DD":
      return `${year}-${twoDigits(month)}-${twoDigits(day)}`;
  }
}
