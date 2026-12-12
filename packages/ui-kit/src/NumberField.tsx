import { useState, type KeyboardEvent, type ReactNode } from "react";
import { parseFieldNumber } from "./lib/clamp-number";
import { Popover } from "./Popover";
import styles from "./NumberField.module.scss";

interface NumberFieldProps {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  /** Values the caret menu offers; any value in range can still be typed. */
  presetList: number[];
  presetListLabel: string;
  leadIcon?: ReactNode;
  onChange: (value: number) => void;
}

/**
 * A number in a well: type and press Enter (or leave the field), step with ↑ and ↓, or pick a preset.
 * Out-of-range input is clamped; anything that is not a number puts the old value back.
 */
export function NumberField({ label, value, unit, min, max, presetList, presetListLabel, leadIcon, onChange }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = (next: number | null) => {
    setDraft(null);

    if (next !== null && next !== value) onChange(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      commit(parseFieldNumber(draft ?? String(value), min, max));
    } else if (event.key === "Escape") {
      setDraft(null);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      commit(parseFieldNumber(String(value + (event.key === "ArrowUp" ? 1 : -1)), min, max));
    }
  };

  return (
    <Popover
      align="end"
      trigger={({ isOpen, toggle }) => (
        <div className={styles.field} title={label}>
          {leadIcon !== undefined && <span className={styles.lead}>{leadIcon}</span>}
          <input
            className={styles.input}
            aria-label={label}
            inputMode="decimal"
            size={String(max).length + 1}
            value={draft ?? String(value)}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => draft !== null && commit(parseFieldNumber(draft, min, max))}
            onKeyDown={handleKeyDown}
          />
          <span className={styles.unit}>{unit}</span>
          <button type="button" className={styles.caret} aria-label={presetListLabel} aria-expanded={isOpen} onClick={toggle}>
            <svg viewBox="0 0 256 256" aria-hidden>
              <path d="M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z" />
            </svg>
          </button>
        </div>
      )}
    >
      {(close) => (
        <div className={styles.presetList} role="listbox" aria-label={presetListLabel}>
          {presetList.map((preset) => (
            <button
              key={preset}
              type="button"
              role="option"
              className={styles.preset}
              aria-selected={preset === value}
              onClick={() => {
                commit(preset);
                close();
              }}
            >
              <span>
                {preset} {unit}
              </span>
              {preset === value && (
                <svg viewBox="0 0 256 256" className={styles.check} aria-hidden>
                  <path d="M232.49,80.49l-128,128a12,12,0,0,1-17,0l-56-56a12,12,0,1,1,17-17L96,183,215.51,63.51a12,12,0,0,1,17,17Z" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </Popover>
  );
}
