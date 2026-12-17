import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { I18nProvider } from "./I18nProvider";
import { DEFAULT_MESSAGES } from "./load-messages";
import type { EditorLocale } from "./locales";
import type { Messages } from "./messages";
import { mergeMessages } from "./merge-messages";
import { useTranslations } from "./use-translations";

function Position({ page, total }: { page: number; total: number }) {
  return useTranslations("pages")("position", { page, total });
}

function render(element: React.ReactElement, locale: EditorLocale, messages: Messages) {
  return renderToString(createElement(I18nProvider, { locale, messages, children: element }));
}

it("puts the values into a text, numbers in the language's digits", () => {
  const messages = mergeMessages(DEFAULT_MESSAGES, { pages: { position: "Сторінки {page, number} / {total, number}" } });

  expect(render(createElement(Position, { page: 3, total: 12345 }), "uk", messages)).toBe("Сторінки 3 / 12 345");
  expect(render(createElement(Position, { page: 3, total: 12345 }), "en", DEFAULT_MESSAGES)).toBe("Pages 3 / 12,345");
});
