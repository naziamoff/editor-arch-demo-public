import type { MessageValues } from "./messages";

const PLACEHOLDER_PATTERN = /\{(\w+)\}/g;

/**
 * One formatter per locale for the life of the page: building an `Intl.NumberFormat` costs some ten microseconds,
 * and texts with numbers (render counters, page positions) are formatted on every render of a page or thumbnail.
 */
const numberFormatByLocale = new Map<string, Intl.NumberFormat>();

function numberFormatOf(locale: string): Intl.NumberFormat {
  let numberFormat = numberFormatByLocale.get(locale);

  if (numberFormat === undefined) {
    numberFormat = new Intl.NumberFormat(locale);
    numberFormatByLocale.set(locale, numberFormat);
  }

  return numberFormat;
}

/**
 * Puts `values` into the `{name}` placeholders of `message`, numbers in the locale's digits. The syntax is a subset
 * of ICU, so the texts stay valid when plurals arrive with a full ICU formatter. A placeholder without a value stays
 * as it is: a visible slip rather than an empty gap.
 */
export function formatMessage(message: string, values: MessageValues | undefined, locale: string): string {
  if (values === undefined) return message;

  return message.replace(PLACEHOLDER_PATTERN, (placeholder, name: string) => {
    const value = values[name];

    if (value === undefined) return placeholder;

    return typeof value === "number" ? numberFormatOf(locale).format(value) : value;
  });
}
