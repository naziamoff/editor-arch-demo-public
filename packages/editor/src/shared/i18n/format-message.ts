import type { MessageValues } from "./messages";

const PLACEHOLDER_PATTERN = /\{(\w+)\}/g;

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

    return typeof value === "number" ? new Intl.NumberFormat(locale).format(value) : value;
  });
}
