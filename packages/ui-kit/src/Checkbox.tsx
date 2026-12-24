import type { MouseEvent } from "react";
import styles from "./Checkbox.module.scss";

interface CheckboxProps {
  /** What the box is for, for a screen reader: the box itself shows no text. */
  ariaLabel: string;
  isChecked: boolean;
  /** Gets the click, so a checkbox inside something clickable can keep it from the parent. */
  onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}

/** A bare check box, ticked or not. */
export function Checkbox({ ariaLabel, isChecked, onToggle, className }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isChecked}
      aria-label={ariaLabel}
      className={className === undefined ? styles.checkbox : `${styles.checkbox} ${className}`}
      onClick={onToggle}
    >
      <svg className={styles.mark} viewBox="0 0 16 16" aria-hidden>
        <path d="M3.5 8.5l3 3 6-7" />
      </svg>
    </button>
  );
}
