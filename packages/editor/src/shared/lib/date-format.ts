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

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The day, when it is one: a real month and a day it has. */
function validDay(year: number, month: number, day: number): CalendarDay | null {
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;

  return { year, month, day };
}

/** A two-digit year is this century's. */
const fullYear = (value: number) => (value < 100 ? 2000 + value : value);

/** The order of the day's parts in a format written in digits. */
const DIGIT_ORDER: Readonly<Partial<Record<DateFormat, readonly ("year" | "month" | "day")[]>>> = {
  "MM/DD/YYYY": ["month", "day", "year"],
  "DD.MM.YYYY": ["day", "month", "year"],
  "YYYY-MM-DD": ["year", "month", "day"],
};

/**
 * The day in what was typed, read as `format` asks, or null when it is not one. Lenient about how the parts are
 * set apart, padding and a two-digit year; a format with the month's name also takes its first three letters, or the
 * digits of MM/DD/YYYY.
 */
export function parseDate(text: string, format: DateFormat): CalendarDay | null {
  const numberList = (text.match(/\d+/g) ?? []).map(Number);
  const order = DIGIT_ORDER[format];

  if (order !== undefined) {
    if (numberList.length !== 3) return null;

    const part = (name: "year" | "month" | "day") => numberList[order.indexOf(name)] ?? 0;

    return validDay(fullYear(part("year")), part("month"), part("day"));
  }

  const monthIndex = MONTH_NAME_LIST.findIndex((name) => text.toLowerCase().includes(name.slice(0, 3).toLowerCase()));

  if (monthIndex < 0) return parseDate(text, "MM/DD/YYYY");
  if (numberList.length !== 2) return null;

  const [day = 0, year = 0] = numberList;

  return validDay(fullYear(year), monthIndex + 1, day);
}
