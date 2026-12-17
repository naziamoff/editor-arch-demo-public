/**
 * The texts of one namespace: `const t = useTranslations("shapes")`, then `t("cursorTip.rect")` or
 * `t("position", { page, total })`. Without a namespace, keys are full paths: for a key kept in config
 * (`ToolLook.labelKey`), which may come from any namespace. Keys and the values each text needs are checked at
 * compile time, from `locales/en.d.json.ts`.
 */
export { useTranslations } from "use-intl";
