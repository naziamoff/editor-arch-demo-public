import { useTranslations } from "use-intl";
import type { FormFieldKind, FormFieldObject } from "@editor/document/model/primitive";
import type { MessageKey } from "@/shared/i18n/messages";
import styles from "./FormFieldGraphic.module.scss";

const KIND_LABEL_KEY: Record<FormFieldKind, MessageKey<"formField">> = {
  text: "kind.text",
};

/** The label stays readable in a low field and never outgrows a tall one, in page units. */
const MIN_LABEL_SIZE = 6;
const MAX_LABEL_SIZE = 12;

/** The name a field shows: its own, or its kind and number ("Text 2") until it has one. */
export function useFormFieldLabel(field: Pick<FormFieldObject, "fieldKind" | "ordinal" | "name">): string {
  const t = useTranslations("formField");
  const own = field.name.trim();

  return own === "" ? t("defaultName", { kind: t(KIND_LABEL_KEY[field.fieldKind]), ordinal: field.ordinal }) : own;
}

/** A form field on the page: a tinted box with its name, where the reader will fill it in. */
export function FormFieldGraphic({ field }: { field: FormFieldObject }) {
  const label = useFormFieldLabel(field);
  const fontSize = Math.max(MIN_LABEL_SIZE, Math.min(MAX_LABEL_SIZE, field.height * 0.5));

  return (
    <span className={styles.field} data-field-kind={field.fieldKind}>
      <span className={styles.label} style={{ fontSize }}>
        {label}
      </span>
    </span>
  );
}

/** A form field on a page thumbnail: its box only, in the field's tint. */
export function FormFieldThumbnail({ field }: { field: FormFieldObject }) {
  return (
    <span
      className={styles.thumbnail}
      style={{ left: field.position.x, top: field.position.y, width: field.width, height: field.height }}
    />
  );
}
