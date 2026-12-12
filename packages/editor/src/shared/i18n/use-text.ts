import { useCallback } from "react";
import { TEXT_DICTIONARY, type TextKey } from "./text-dictionary";
import { useLocale } from "./TextProvider";

export function useText() {
  const locale = useLocale();

  return useCallback((key: TextKey) => TEXT_DICTIONARY[locale][key], [locale]);
}
