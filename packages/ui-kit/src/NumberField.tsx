import { useState, type KeyboardEvent, type ReactNode } from "react";
import { parseFieldNumber } from "./lib/clamp-number";
import { Popover } from "./Popover";
import styles from "./NumberField.module.scss";

interface NumberFieldBaseProps {
  label: string;
  unit: string;
  min: number;
  max: number;
  /** Values the caret menu offers; any value in range can still be typed. */
  presetList: number[];
  presetListLabel: string;
  leadIcon?: ReactNode;
}

interface PlainNumberFieldProps extends NumberFieldBaseProps {
  value: number;
  autoLabel?: undefined;
  onChange: (value: number) => void;
}

/** A field that can also hold no number: null shows as `autoLabel` ("Auto"), first in the menu. */
interface AutoNumberFieldProps extends NumberFieldBaseProps {
  value: number | null;
  autoLabel: string;
  onChange: (value: number | null) => void;
}

type NumberFieldProps = PlainNumberFieldProps | AutoNumberFieldProps;

/** What was typed: a number, Auto (nothing, or the start of its name) when the field has it, or neither. */
function parseDraft(draft: string, min: number, max: number, autoLabel: string | undefined): number | null | undefined {
  const typed = draft.trim().toLocaleLowerCase();

  if (autoLabel !== undefined && (typed === "" || autoLabel.toLocaleLowerCase().startsWith(typed))) return null;

  return parseFieldNumber(draft, min, max) ?? undefined;
}

/**
 * A number in a well: type and press Enter (or leave the field), step with ↑ and ↓, or pick a preset.
 * Out-of-range input is clamped; anything that is not a number puts the old value back.
 */
export function NumberField(props: NumberFieldProps) {
  const { label, value, unit, min, max, presetList, presetListLabel, leadIcon, autoLabel } = props;
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value === null ? (autoLabel ?? "") : String(value);

  /** `undefined`: nothing usable was typed, the old value stays. */
  const commit = (next: number | null | undefined) => {
    setDraft(null);

    if (next === undefined || next === value) return;
    // Null only comes from Auto, which only a field with `autoLabel` offers.
    (props.onChange as (value: number | null) => void)(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      if (draft !== null) commit(parseDraft(draft, min, max, autoLabel));
    } else if (event.key === "Escape") {
      setDraft(null);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      // Auto has no number to step from: the first step starts at the nearest end of the range.
      const from = value ?? (event.key === "ArrowUp" ? min - 1 : max + 1);

      commit(parseFieldNumber(String(from + (event.key === "ArrowUp" ? 1 : -1)), min, max) ?? undefined);
    }
  };

  const optionList: (number | null)[] = autoLabel === undefined ? presetList : [null, ...presetList];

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
            size={Math.max(String(max).length, autoLabel?.length ?? 0) + 1}
            value={draft ?? shown}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => draft !== null && commit(parseDraft(draft, min, max, autoLabel))}
            onKeyDown={handleKeyDown}
          />
          {value !== null && <span className={styles.unit}>{unit}</span>}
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
          {optionList.map((preset) => (
            <button
              key={preset ?? "auto"}
              type="button"
              role="option"
              className={styles.preset}
              aria-selected={preset === value}
              onClick={() => {
                commit(preset);
                close();
              }}
            >
              <span>{preset === null ? autoLabel : `${preset} ${unit}`}</span>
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
