import type { ReactNode } from "react";
import styles from "./SegmentedControl.module.scss";

export interface SegmentedOption {
  id: string;
  label: string;
  /** With an icon the option shows only it; the label becomes its name and tooltip. */
  icon?: ReactNode;
}

interface SegmentedControlProps {
  ariaLabel: string;
  optionList: SegmentedOption[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export function SegmentedControl({ ariaLabel, optionList, selectedId, onSelect }: SegmentedControlProps) {
  return (
    <div className={styles.control} role="radiogroup" aria-label={ariaLabel}>
      {optionList.map(({ id, label, icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          className={styles.option}
          aria-checked={id === selectedId}
          aria-label={icon === undefined ? undefined : label}
          title={icon === undefined ? undefined : label}
          data-icon-only={icon !== undefined}
          onClick={() => onSelect(id)}
        >
          {icon ?? label}
        </button>
      ))}
    </div>
  );
}
