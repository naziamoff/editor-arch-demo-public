import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { ReportWarning } from "@/shared/error-reporting/editor-operation";
import { ErrorReportingProvider } from "@/shared/error-reporting/ErrorReportingProvider";
import { I18nProvider } from "./I18nProvider";
import { DEFAULT_MESSAGES } from "./load-messages";
import type { EditorLocale } from "./locales";
import type { Messages } from "./messages";
import { mergeMessages } from "./merge-messages";
import { useTranslations } from "./use-translations";

function Position({ page, total }: { page: number; total: number }) {
  return useTranslations("pages")("position", { page, total });
}

function Tools() {
  return useTranslations("toolbar")("tools");
}

function render(element: React.ReactElement, locale: EditorLocale, messages: Messages, reportWarning: ReportWarning = vi.fn()) {
  const children = createElement(I18nProvider, { locale, messages, children: element });

  return renderToString(createElement(ErrorReportingProvider, { reportError: vi.fn(), reportWarning, children }));
}

it("puts the values into a text, numbers in the language's digits", () => {
  const messages = mergeMessages(DEFAULT_MESSAGES, { pages: { position: "Сторінки {page, number} / {total, number}" } });

  expect(render(createElement(Position, { page: 3, total: 12345 }), "uk", messages)).toBe("Сторінки 3 / 12 345");
  expect(render(createElement(Position, { page: 3, total: 12345 }), "en", DEFAULT_MESSAGES)).toBe("Pages 3 / 12,345");
});

it("shows the English text of a broken translation and reports it as a warning", () => {
  const reportWarning = vi.fn<ReportWarning>();
  const messages = mergeMessages(DEFAULT_MESSAGES, { toolbar: { tools: "Інструменти {" } });

  expect(render(createElement(Tools), "uk", messages, reportWarning)).toBe("Tools");
  expect(reportWarning).toHaveBeenCalledWith(
    { layer: "editor", code: "message-unformattable", facts: { key: "toolbar.tools", locale: "uk", intlCode: "INVALID_MESSAGE" } },
    { operation: "message.format" },
  );
});
