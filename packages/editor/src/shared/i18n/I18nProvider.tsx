import { createContext, useContext, useMemo, type ReactNode } from "react";
import { DEFAULT_MESSAGES } from "./load-messages";
import { DEFAULT_LOCALE, type EditorLocale } from "./locales";
import type { Messages } from "./messages";

interface I18nContextValue {
  locale: EditorLocale;
  messages: Messages;
}

const I18nContext = createContext<I18nContextValue>({ locale: DEFAULT_LOCALE, messages: DEFAULT_MESSAGES });

interface I18nProviderProps {
  locale: EditorLocale;
  /** Already loaded: the editor is rendered once its texts are there (`loadMessages`). */
  messages: Messages;
  children: ReactNode;
}

export function I18nProvider({ locale, messages, children }: I18nProviderProps) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

/** The editor's language, for what `Intl` formats (a date's month name). */
export function useLocale(): EditorLocale {
  return useI18n().locale;
}
