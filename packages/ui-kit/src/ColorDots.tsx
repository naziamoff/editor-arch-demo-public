import type { CSSProperties } from "react";
import { ColorPicker, swatchBackground, type ColorPickerText } from "./ColorPicker";
import { Popover } from "./Popover";
import styles from "./ColorDots.module.scss";

const WHEEL_BACKGROUND =
  "radial-gradient(circle, rgb(255 255 255 / 70%) 0 22%, transparent 64%), conic-gradient(#ff8a8a, #ffd66b, #a6f0a0, #8fd8ff, #c9a8ff, #ff9fd8, #ff8a8a)";

interface ColorDotsProps {
  label: string;
  colorList: string[];
  selectedColor: string;
  customLabel: string;
  pickerText: ColorPickerText;
  onChange: (color: string) => void;
}

function Dot({ color, isSelected }: { color: string; isSelected: boolean }) {
  return (
    <span
      className={styles.swatch}
      data-selected={isSelected}
      style={{ background: swatchBackground(color), "--editor-swatch-color": color } as CSSProperties}
    />
  );
}

/**
 * A few colours as dots, then a colour wheel for any other: it opens the full picker, and while a colour
 * outside the dots is in use the wheel shows that colour instead.
 */
export function ColorDots({ label, colorList, selectedColor, customLabel, pickerText, onChange }: ColorDotsProps) {
  const isCustom = !colorList.includes(selectedColor);

  return (
    <div className={styles.dots} role="radiogroup" aria-label={label}>
      {colorList.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          className={styles.dot}
          aria-label={`${pickerText.colorLabel} ${color}`}
          aria-checked={color === selectedColor}
          onClick={() => onChange(color)}
        >
          <Dot color={color} isSelected={color === selectedColor} />
        </button>
      ))}
      <Popover
        trigger={({ isOpen, toggle }) => (
          <button
            type="button"
            role="radio"
            className={styles.dot}
            data-wheel
            aria-label={isCustom ? `${customLabel} ${selectedColor}` : customLabel}
            title={isCustom ? `${customLabel} ${selectedColor.toUpperCase()}` : customLabel}
            aria-checked={isCustom}
            aria-expanded={isOpen}
            onClick={toggle}
          >
            {isCustom ? <Dot color={selectedColor} isSelected /> : <span className={styles.swatch} style={{ background: WHEEL_BACKGROUND }} />}
          </button>
        )}
      >
        {(close) => (
          <ColorPicker
            title={label}
            selectedColor={selectedColor}
            text={pickerText}
            onPick={(color, { keepOpen }) => {
              if (color !== null) onChange(color);
              if (!keepOpen) close();
            }}
          />
        )}
      </Popover>
    </div>
  );
}
