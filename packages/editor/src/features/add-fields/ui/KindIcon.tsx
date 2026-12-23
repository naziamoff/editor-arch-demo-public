import type { FormFieldKindEntry } from "../config/form-field-kind";
import styles from "./KindIcon.module.scss";

/** A kind of field's icon, its shade in the kind's tint, as the toolbar's icons have it. */
export function KindIcon({ entry, size = 20 }: { entry: FormFieldKindEntry; size?: number }) {
  const { Icon, tint } = entry;

  return (
    <span className={styles.icon} data-tint={tint} style={{ fontSize: size }} aria-hidden>
      <Icon weight="duotone" />
    </span>
  );
}
