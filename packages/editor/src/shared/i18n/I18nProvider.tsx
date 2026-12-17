import type { ReactNode } from "react";
import { IntlProvider } from "use-intl";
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

/**
 * Gives the editor's components the texts of its language: they read them with use-intl's `useTranslations` and
 * `useLocale`, typed from `locales/en.d.json.ts` (see `messages.ts`).
 */
export function I18nProvider({ locale, messages, children }: I18nProviderProps) {
  return (
    <IntlProvider locale={locale} messages={messages} timeZone={TIME_ZONE}>
      {children}
    </IntlProvider>
  );
}
