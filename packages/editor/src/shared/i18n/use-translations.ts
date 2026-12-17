import { useCallback } from "react";
import { formatMessage } from "./format-message";
import { useI18n } from "./I18nProvider";
import type { MessageKey, MessageValues, Namespace } from "./messages";

export type Translate<TNamespace extends Namespace | undefined = undefined> = (
  key: MessageKey<TNamespace>,
  values?: MessageValues,
) => string;

/**
 * The texts of one namespace, the way next-intl gives them: `const t = useTranslations("shapes")`, then
 * `t("cursorTip.rect")` or `t("position", { page, total })`. Without a namespace, keys are full paths: for a key
 * kept in config (`ToolLook.labelKey`), which may come from any namespace.
 */
export function useTranslations(): Translate;
export function useTranslations<TNamespace extends Namespace>(namespace: TNamespace): Translate<TNamespace>;
export function useTranslations(namespace?: Namespace): (key: string, values?: MessageValues) => string {
  const { locale, messages } = useI18n();

  return useCallback(
    (key: string, values?: MessageValues) => {
      const path = namespace === undefined ? key : `${namespace}.${key}`;
      const message = path.split(".").reduce<unknown>((node, part) => (isRecord(node) ? node[part] : undefined), messages);

      // Keys are checked at compile time and the texts are merged over the source ones, so this is a key built
      // around the types: show the path, as next-intl does, rather than nothing.
      if (typeof message !== "string") return path;

      return formatMessage(message, values, locale);
    },
    [namespace, locale, messages],
  );
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}
