import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { addDays, addMonths, isSameDay, monthGrid, type Day } from "./lib/calendar-month";
import styles from "./Calendar.module.scss";

export type { Day as CalendarDay } from "./lib/calendar-month";

interface CalendarProps {
  /** The picked day; the calendar opens on its month, or on today's. */
  value: Day | null;
  today: Day;
  /** BCP 47, for the month's name and the weekdays'. */
  locale: string;
  /** 0 for weeks from Sunday, 1 from Monday. */
  firstWeekday: number;
  previousMonthLabel: string;
  nextMonthLabel: string;
  onPick: (day: Day) => void;
}

const toDate = ({ year, month, day }: Day) => new Date(Date.UTC(year, month - 1, day));

/** Phosphor's caret, on its 256 grid. */
function Caret({ direction }: { direction: "left" | "right" }) {
  return (
    <svg viewBox="0 0 256 256" width="16" height="16" fill="currentColor" aria-hidden>
      <path
        d={
          direction === "left"
            ? "M168.49,199.51a12,12,0,0,1-17,17l-80-80a12,12,0,0,1,0-17l80-80a12,12,0,0,1,17,17L97,128Z"
            : "M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z"
        }
      />
    </svg>
  );
}

/**
 * One month to pick a day from: the arrows turn it, today has a ring, the picked day is filled. The arrow keys go
 * from day to day (up and down by a week), turning the month when they leave it; Enter or Space picks. No Today
 * button: today's ring is in the grid.
 */
export function Calendar({ value, today, locale, firstWeekday, previousMonthLabel, nextMonthLabel, onPick }: CalendarProps) {
  const [focusDay, setFocusDay] = useState<Day>(value ?? today);
  const gridRef = useRef<HTMLDivElement>(null);
  const isKeyboardMoveRef = useRef(false);
  const shown = { year: focusDay.year, month: focusDay.month };
  const dayList = monthGrid(shown.year, shown.month, firstWeekday);
  const monthTitle = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(toDate({ ...shown, day: 1 }));
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const dayLabelFormat = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  useEffect(() => {
    if (!isKeyboardMoveRef.current) return;

    isKeyboardMoveRef.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>("[tabindex='0']")?.focus();
  }, [focusDay]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];

    if (by === undefined) return;

    event.preventDefault();
    event.stopPropagation();
    isKeyboardMoveRef.current = true;
    setFocusDay(addDays(focusDay, by));
  };

  return (
    <div className={styles.calendar}>
      <div className={styles.header}>
        <button type="button" className={styles.turn} aria-label={previousMonthLabel} title={previousMonthLabel} onClick={() => setFocusDay(addMonths(focusDay, -1))}>
          <Caret direction="left" />
        </button>
        <b className={styles.title} aria-live="polite">
          {monthTitle}
        </b>
        <button type="button" className={styles.turn} aria-label={nextMonthLabel} title={nextMonthLabel} onClick={() => setFocusDay(addMonths(focusDay, 1))}>
          <Caret direction="right" />
        </button>
      </div>
      <div className={styles.grid} aria-hidden>
        {dayList.slice(0, 7).map((day) => (
          <span key={`${day.month}-${day.day}`} className={styles.weekday}>
            {weekdayFormat.format(toDate(day))}
          </span>
        ))}
      </div>
      <div ref={gridRef} className={styles.grid} onKeyDown={handleKeyDown}>
        {dayList.map((day) => (
          <button
            key={`${day.month}-${day.day}`}
            type="button"
            className={styles.day}
            data-outside={day.month !== shown.month}
            data-today={isSameDay(day, today)}
            aria-pressed={isSameDay(day, value)}
            aria-label={dayLabelFormat.format(toDate(day))}
            tabIndex={isSameDay(day, focusDay) ? 0 : -1}
            onClick={() => onPick(day)}
          >
            {day.day}
          </button>
        ))}
      </div>
    </div>
  );
}
