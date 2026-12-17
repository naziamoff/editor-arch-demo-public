import type { ReactNode } from "react";
import { IntlProvider, useLocale as useIntlLocale } from "use-intl";
import type { EditorLocale } from "./locales";
import type { Messages } from "./messages";

/** The user's own time zone, said outright: use-intl warns on every date it formats without one. */
const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface I18nProviderProps {
  locale: EditorLocale;
  /** Already loaded: the editor is rendered once its texts are there (`loadMessages`). */
  messages: Messages;
  children: ReactNode;
}

export function I18nProvider({ locale, messages, children }: I18nProviderProps) {
  return (
    <IntlProvider locale={locale} messages={messages} timeZone={TIME_ZONE}>
      {children}
    </IntlProvider>
  );
}

/** The editor's language, for what `Intl` formats (a date's month name). */
export function useLocale(): EditorLocale {
  return useIntlLocale();
}
