import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "./text-dictionary";

const LocaleContext = createContext<Locale>("uk");

interface TextProviderProps {
  locale: Locale;
  children: ReactNode;
}

export function TextProvider({ locale, children }: TextProviderProps) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}
