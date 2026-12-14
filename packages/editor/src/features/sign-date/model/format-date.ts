import type { DateFormat } from "../config/date-format";

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

/**
 * The date as the format says. `d MMMM yyyy` spells the month in the editor's language, in the form it takes next
 * to a day ("12 грудня 2026", "12 December 2026"): the month comes from `Intl`, the order stays the format's.
 */
export function formatDate(date: Date, format: DateFormat, locale: string): string {
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const year = date.getFullYear();

  switch (format) {
    case "dd.MM.yyyy":
      return `${pad(day, 2)}.${pad(month, 2)}.${year}`;
    case "yyyy-MM-dd":
      return `${year}-${pad(month, 2)}-${pad(day, 2)}`;
    case "d MMMM yyyy": {
      const monthName = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" })
        .formatToParts(date)
        .find((part) => part.type === "month")?.value;

      return `${day} ${monthName ?? pad(month, 2)} ${year}`;
    }
  }
}
