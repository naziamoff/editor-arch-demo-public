import type { ChangeEvent } from "react";
import { ColorSwatchButton } from "./ColorSwatchButton";
import styles from "./ColorPalette.module.scss";

interface ColorPaletteProps {
  colorList: string[];
  selectedColor: string;
  colorLabel: string;
  /** Without it the palette offers only the listed colours. */
  customColorLabel?: string;
  onSelect: (color: string) => void;
}

/** Stateless: whoever owns the colour passes it in and stores what comes out. */
export function ColorPalette({ colorList, selectedColor, colorLabel, customColorLabel, onSelect }: ColorPaletteProps) {
  const isCustomSelected = !colorList.includes(selectedColor);

  return (
    <div className={styles.palette}>
      {colorList.map((color) => (
        <ColorSwatchButton
          key={color}
          color={color}
          label={`${colorLabel} ${color}`}
          isSelected={color === selectedColor}
          onClick={() => onSelect(color)}
        />
      ))}
      {customColorLabel !== undefined && (
        <label className={styles.custom} data-selected={isCustomSelected} title={customColorLabel}>
          <input
            type="color"
            className={styles.customInput}
            aria-label={customColorLabel}
            value={selectedColor}
            onChange={(event: ChangeEvent<HTMLInputElement>) => onSelect(event.target.value)}
          />
        </label>
      )}
    </div>
  );
}
