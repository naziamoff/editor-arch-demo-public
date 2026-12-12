import type { CSSProperties } from "react";
import styles from "./ColorSwatchButton.module.scss";

interface ColorSwatchButtonProps {
  color: string;
  label: string;
  isSelected: boolean;
  onClick: () => void;
}

export function ColorSwatchButton({ color, label, isSelected, onClick }: ColorSwatchButtonProps) {
  return (
    <button
      type="button"
      className={styles.swatch}
      style={{ backgroundColor: color, "--editor-swatch-color": color } as CSSProperties}
      aria-label={label}
      aria-pressed={isSelected}
      onClick={onClick}
    />
  );
}
