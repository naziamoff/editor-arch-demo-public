import type { ReactNode } from "react";
import styles from "./ToolbarButton.module.scss";

/** A tool tint token, `$editor-tool-tint-<n>-color`. */
export type ToolTint = 1 | 2 | 3 | 4 | 5 | 6 | 7;

interface ToolbarButtonProps {
  label?: string;
  ariaLabel?: string;
  icon?: ReactNode;
  /**
   * Tints the shaded part of a duotone icon with one of the tool tint tokens: what tells the tools apart at a glance.
   * Icons without a duotone layer stay in the text colour.
   */
  tint?: ToolTint;
  /** Shown as a key chip in the tooltip. */
  shortcut?: string;
  /** Second line of the tooltip; without it and without a shortcut the button gets a plain title. */
  description?: string;
  /** "danger" paints a destructive action (delete) red. */
  tone?: "default" | "danger";
  isPressed?: boolean;
  isDisabled?: boolean;
  onClick: () => void;
}

export function ToolbarButton({
  label,
  ariaLabel,
  icon,
  tint,
  shortcut,
  description,
  tone = "default",
  isPressed = false,
  isDisabled = false,
  onClick,
}: ToolbarButtonProps) {
  const name = ariaLabel ?? label;
  const hasTooltip = shortcut !== undefined || description !== undefined;

  return (
    <button
      type="button"
      className={styles.button}
      aria-label={name}
      aria-keyshortcuts={shortcut}
      title={hasTooltip ? undefined : name}
      aria-pressed={isPressed}
      disabled={isDisabled}
      data-icon-only={label === undefined}
      data-tone={tone}
      onClick={onClick}
    >
      {icon !== undefined && (
        <span className={styles.icon} data-tint={tint}>
          {icon}
        </span>
      )}
      {label !== undefined && <span className={styles.label}>{label}</span>}
      {hasTooltip && (
        <span className={styles.tooltip} aria-hidden>
          <span className={styles.tooltipTitle}>
            <b>{name}</b>
            {shortcut !== undefined && <kbd className={styles.key}>{shortcut}</kbd>}
          </span>
          {description !== undefined && <span className={styles.tooltipDescription}>{description}</span>}
        </span>
      )}
    </button>
  );
}
