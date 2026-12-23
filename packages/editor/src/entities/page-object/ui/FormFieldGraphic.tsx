import { CalendarBlankIcon, CaretDownIcon, SignatureIcon } from "@phosphor-icons/react";
import { useTranslations } from "use-intl";
import type { FormFieldKind, FormFieldObject } from "@editor/document/model/primitive";
import type { MessageKey } from "@/shared/i18n/messages";
import styles from "./FormFieldGraphic.module.scss";

const KIND_LABEL_KEY: Record<FormFieldKind, MessageKey<"formField">> = {
  text: "kind.text",
  checkbox: "kind.checkbox",
  radio: "kind.radio",
  dropdown: "kind.dropdown",
  date: "kind.date",
  signature: "kind.signature",
};

/** With Auto size the label stays readable in a low field and never outgrows a tall one, in page units. */
const MIN_LABEL_SIZE = 6;
const MAX_LABEL_SIZE = 12;

/** The name a field shows: its own, or its kind and number ("Text 2") until it has one. */
export function useFormFieldLabel(field: Pick<FormFieldObject, "fieldKind" | "ordinal" | "name">): string {
  const t = useTranslations("formField");
  const own = field.name.trim();

  return own === "" ? t("defaultName", { kind: t(KIND_LABEL_KEY[field.fieldKind]), ordinal: field.ordinal }) : own;
}

/**
 * A form field on the page: a tinted box with its name, where the reader will fill it in. The name is set in the
 * field's font size, so the size shows before export; a required field has a star.
 */
export function FormFieldGraphic({ field }: { field: FormFieldObject }) {
  const label = useFormFieldLabel(field);
  const isBox = field.fieldKind === "checkbox" || field.fieldKind === "radio";
  const fontSize = field.fontSize ?? Math.max(MIN_LABEL_SIZE, Math.min(MAX_LABEL_SIZE, field.height * 0.5));

  return (
    <span className={styles.field} data-field-kind={field.fieldKind} title={isBox ? label : undefined}>
      {/* A signature field leads with the pen, as the place to sign. */}
      {field.fieldKind === "signature" && <SignatureIcon className={styles.signIcon} aria-hidden />}
      {/* A checkbox or a radio button is too small for its name: the panel's list and the tooltip carry it. */}
      {!isBox && (
        <span className={styles.label} style={{ fontSize }}>
          {label}
        </span>
      )}
      {/* A dropdown shows its caret and a date field its calendar, so each reads as what it takes. */}
      {field.fieldKind === "dropdown" && <CaretDownIcon className={styles.caret} aria-hidden />}
      {field.fieldKind === "date" && <CalendarBlankIcon className={styles.caret} aria-hidden />}
      {field.required && (
        <span className={styles.requiredMark} aria-hidden>
          *
        </span>
      )}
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
