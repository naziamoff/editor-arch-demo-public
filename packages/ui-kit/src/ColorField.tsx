import { ColorPicker, NO_COLOR_BACKGROUND, swatchBackground, type ColorPickerText } from "./ColorPicker";
import { Popover } from "./Popover";
import styles from "./ColorField.module.scss";

interface ColorFieldProps {
  label: string;
  color: string | null;
  /** "ring" shows the colour as a donut: how a stroke colour reads next to a fill. */
  look?: "fill" | "ring";
  text: ColorPickerText;
  colorList?: string[];
  onChange: (color: string | null) => void;
}

function ringBackground(color: string): string {
  return `radial-gradient(circle, transparent 4.5px, ${color} 5px, ${color} 8px, color-mix(in oklab, ${color} 70%, #000) 10px)`;
}

/** A round swatch in a well; opens the colour picker. */
export function ColorField({ label, color, look = "fill", text, colorList, onChange }: ColorFieldProps) {
  const background = color === null ? NO_COLOR_BACKGROUND : look === "ring" ? ringBackground(color) : swatchBackground(color);

  return (
    <Popover
      trigger={({ isOpen, toggle }) => (
        <button
          type="button"
          className={styles.button}
          aria-label={label}
          title={label}
          aria-expanded={isOpen}
          onClick={toggle}
        >
          <span className={styles.swatch} style={{ background }} />
        </button>
      )}
    >
      {(close) => (
        <ColorPicker
          title={label}
          selectedColor={color}
          text={text}
          colorList={colorList}
          onPick={(picked, { keepOpen }) => {
            onChange(picked);
            if (!keepOpen) close();
          }}
        />
      )}
    </Popover>
  );
}
