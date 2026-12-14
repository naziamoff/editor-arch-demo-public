import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Locale, TextDictionary, TextTable } from "./text-dictionary";

interface TextContextValue {
  locale: Locale;
  table: TextTable;
}

const TextContext = createContext<TextContextValue>({ locale: "uk", table: {} });

interface TextProviderProps {
  locale: Locale;
  /** Every slice's texts, merged by the app. */
  dictionary: TextDictionary;
  children: ReactNode;
}

export function TextProvider({ locale, dictionary, children }: TextProviderProps) {
  const value = useMemo(() => ({ locale, table: dictionary[locale] }), [locale, dictionary]);

  return <TextContext.Provider value={value}>{children}</TextContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(TextContext).locale;
}

export function useTextTable(): TextTable {
  return useContext(TextContext).table;
}
