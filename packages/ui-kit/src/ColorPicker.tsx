import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { hexToHsv, hsvToHex, normalizeHex, type Hsv } from "./lib/color";
import styles from "./ColorPicker.module.scss";

/** Colours every picker offers before "any colour": darks, warm, cool, greens. */
export const PICKER_COLOR_LIST = [
  "#1d1d21",
  "#5a5c66",
  "#9a5b2e",
  "#c2410c",
  "#e5484d",
  "#d9338b",
  "#7c5cff",
  "#2f7bff",
  "#0ea5e9",
  "#0f766e",
  "#16a34a",
  "#f5a524",
];

export interface ColorPickerText {
  colorLabel: string;
  anyColorLabel: string;
  hexLabel: string;
  /** With it the picker starts with a "no colour" cell (a fill can be off). */
  noneLabel?: string;
}

interface ColorPickerProps {
  title: string;
  selectedColor: string | null;
  text: ColorPickerText;
  colorList?: string[];
  /** `keepOpen` is set while the colour comes from dragging in the colour square: the menu stays for more. */
  onPick: (color: string | null, options: { keepOpen: boolean }) => void;
}

/** Lit from the top left, like the swatches in the toolbar. */
export function swatchBackground(color: string): string {
  return `radial-gradient(circle at 34% 28%, color-mix(in oklab, ${color} 55%, #fff) 0%, ${color} 52%, color-mix(in oklab, ${color} 78%, #000) 100%)`;
}

export const NO_COLOR_BACKGROUND =
  "linear-gradient(135deg, transparent calc(50% - 1px), #e5484d calc(50% - 1px), #e5484d calc(50% + 1px), transparent calc(50% + 1px)), #fff";

function fraction(event: PointerEvent<HTMLElement>): { x: number; y: number } {
  const box = event.currentTarget.getBoundingClientRect();

  return {
    x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
    y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
  };
}

export function ColorPicker({ title, selectedColor, text, colorList = PICKER_COLOR_LIST, onPick }: ColorPickerProps) {
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(selectedColor ?? "#e5484d"));
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const liveColor = hsvToHex(hsv);

  const dragOn = (read: (event: PointerEvent<HTMLDivElement>) => Hsv) => ({
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      setHsv(read(event));
      setHexDraft(null);
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) setHsv(read(event));
    },
    // Applied once the drag ends, so one drag is one change.
    onPointerUp: (event: PointerEvent<HTMLDivElement>) => onPick(hsvToHex(read(event)), { keepOpen: true }),
  });

  const handleSquareKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 0.1 : 0.01;
    const move: Partial<Record<string, Partial<Hsv>>> = {
      ArrowLeft: { s: Math.max(0, hsv.s - step) },
      ArrowRight: { s: Math.min(1, hsv.s + step) },
      ArrowUp: { v: Math.min(1, hsv.v + step) },
      ArrowDown: { v: Math.max(0, hsv.v - step) },
    };
    const change = move[event.key];

    if (change !== undefined) {
      event.preventDefault();
      setHsv({ ...hsv, ...change });
    } else if (event.key === "Enter") {
      onPick(liveColor, { keepOpen: false });
    }
  };

  const commitHex = () => {
    const color = hexDraft === null ? null : normalizeHex(hexDraft);

    if (color !== null) {
      setHsv(hexToHsv(color));
      onPick(color, { keepOpen: false });
    }

    setHexDraft(null);
  };

  return (
    <div className={styles.picker}>
      <div className={styles.section}>{title}</div>
      <div className={styles.grid} role="listbox" aria-label={title}>
        {text.noneLabel !== undefined && (
          <button
            type="button"
            role="option"
            className={styles.cell}
            aria-label={text.noneLabel}
            title={text.noneLabel}
            aria-selected={selectedColor === null}
            onClick={() => onPick(null, { keepOpen: false })}
          >
            <span className={styles.swatch} style={{ background: NO_COLOR_BACKGROUND }} />
          </button>
        )}
        {colorList.map((color) => (
          <button
            key={color}
            type="button"
            role="option"
            className={styles.cell}
            aria-label={`${text.colorLabel} ${color}`}
            aria-selected={color === selectedColor}
            onClick={() => onPick(color, { keepOpen: false })}
          >
            <span className={styles.swatch} style={{ background: swatchBackground(color) }} />
          </button>
        ))}
      </div>
      <div className={styles.section}>{text.anyColorLabel}</div>
      <div className={styles.any}>
        <div
          className={styles.square}
          style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
          role="slider"
          tabIndex={0}
          aria-label={text.anyColorLabel}
          aria-valuetext={liveColor}
          onKeyDown={handleSquareKey}
          {...dragOn((event) => {
            const { x, y } = fraction(event);

            return { ...hsv, s: x, v: 1 - y };
          })}
        >
          <span className={styles.knob} style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: liveColor }} />
        </div>
        <div
          className={styles.hue}
          {...dragOn((event) => ({ ...hsv, h: fraction(event).x * 360 }))}
        >
          <span className={styles.knob} style={{ left: `${(hsv.h / 360) * 100}%`, top: "50%", background: `hsl(${hsv.h} 100% 50%)` }} />
        </div>
      </div>
      <label className={styles.hex}>
        <span className={styles.hexSwatch} style={{ "--editor-swatch": swatchBackground(liveColor) } as CSSProperties} />
        #
        <input
          aria-label={text.hexLabel}
          maxLength={7}
          spellCheck={false}
          value={hexDraft ?? liveColor.slice(1).toUpperCase()}
          onChange={(event) => setHexDraft(event.target.value)}
          onBlur={commitHex}
          onKeyDown={(event) => {
            if (event.key === "Enter") commitHex();
          }}
        />
      </label>
    </div>
  );
}
