import { useCallback, type ReactNode } from "react";
import { createTranslator, IntlErrorCode, IntlProvider, type IntlError } from "use-intl";
import { useReportWarning } from "@/shared/error-reporting/ErrorReportingProvider";
import { DEFAULT_MESSAGES } from "./load-messages";
import { DEFAULT_LOCALE, type EditorLocale } from "./locales";
import type { Messages } from "./messages";

/** The user's own time zone, said outright: use-intl warns on every date it formats without one. */
const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The source texts, for a text of another language that could not be shown. */
const sourceTranslate = createTranslator({
  locale: DEFAULT_LOCALE,
  messages: DEFAULT_MESSAGES,
  timeZone: TIME_ZONE,
  onError: () => {},
  getMessageFallback: ({ key, namespace }) => pathOf(key, namespace),
});

interface I18nProviderProps {
  locale: EditorLocale;
  /** Already loaded: the editor is rendered once its texts are there (`loadMessages`). */
  messages: Messages;
  children: ReactNode;
}

/**
 * Gives the editor's components the texts of its language: they read them with use-intl's `useTranslations` and
 * `useLocale`, typed from `locales/en.d.json.ts` (see `messages.ts`).
 */
export function I18nProvider({ locale, messages, children }: I18nProviderProps) {
  const reportWarning = useReportWarning();

  // Types and tests keep every text showable, so this is the safety net: the user gets the English text where it
  // needs no values, the key where it does (the fallback is not given them), and the host a warning.
  const getMessageFallback = useCallback(
    ({ error, key, namespace }: { error: IntlError; key: string; namespace?: string }) => {
      const path = pathOf(key, namespace);

      if (!isIntlRuntimeBroken(error)) {
        reportWarning(
          { layer: "editor", code: "message-unformattable", facts: { key: path, locale, intlCode: error.code } },
          { operation: "message.format" },
        );
      }

      return locale === DEFAULT_LOCALE ? path : sourceTranslate(path as never);
    },
    [locale, reportWarning],
  );

  return (
    <IntlProvider
      locale={locale}
      messages={messages}
      timeZone={TIME_ZONE}
      // Each failed text is reported where its fallback is chosen, the one place that knows its key.
      onError={ignoreError}
      getMessageFallback={getMessageFallback}
    >
      {children}
    </IntlProvider>
  );
}

function ignoreError() {}

function pathOf(key: string, namespace: string | undefined): string {
  return namespace === undefined ? key : `${namespace}.${key}`;
}

const INTL_FORMATTER_NAME_LIST = ["NumberFormat", "DateTimeFormat", "PluralRules"] as const;

/**
 * A browser whose `Intl` lacks what ICU needs fails on every text with a number or a plural, and nothing in the
 * editor can fix it: not worth a warning per text.
 */
function isIntlRuntimeBroken(error: IntlError): boolean {
  if (error.code !== IntlErrorCode.INVALID_MESSAGE) return false;

  return INTL_FORMATTER_NAME_LIST.some((name) => typeof Intl[name]?.supportedLocalesOf !== "function");
}
