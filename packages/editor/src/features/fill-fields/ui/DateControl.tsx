import { CalendarBlankIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl";
import { Calendar } from "@editor/ui-kit/Calendar";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { DEFAULT_DATE_FORMAT, formatDate, parseDate, type CalendarDay } from "@/shared/lib/date-format";
import { useControlProps, useDraft, useStepKeys, type FieldControlProps } from "./field-control";
import { useFillActions } from "./use-fill-actions";
import styles from "./FillLayer.module.scss";

/** The week's first day where the editor's language is spoken: 0 for Sunday, 1 for Monday. */
function firstWeekdayOf(locale: string): number {
  const intlLocale = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
  const firstDay = intlLocale.getWeekInfo?.().firstDay ?? intlLocale.weekInfo?.firstDay;

  // Intl counts Monday as 1 and Sunday as 7.
  return firstDay === undefined ? (locale.startsWith("en") ? 0 : 1) : firstDay % 7;
}

function todayOf(now: Date): CalendarDay {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

/**
 * A day typed in any way the format reads, written back in the format; what is not a day stays, marked, until fixed.
 * Or picked from the calendar: it opens from the button at the field's end or a click in the field, and closes on a
 * pick, Escape, typing or a click elsewhere. Arrow down goes from the field into it.
 */
export function DateControl(props: FieldControlProps) {
  const t = useTranslations("fillFields");
  const locale = useLocale();
  const scale = useScale();
  const { placed } = props;
  const { field } = placed;
  const format = field.dateFormat ?? DEFAULT_DATE_FORMAT;
  const controlProps = useControlProps(props);
  const { fill, step } = useFillActions();
  const { draft, setDraft, take } = useDraft();
  const [isInvalid, setIsInvalid] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isCalendarOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || wrapRef.current?.contains(event.target) !== true) setIsCalendarOpen(false);
    };

    window.addEventListener("pointerdown", handlePointerDown, true);

    return () => window.removeEventListener("pointerdown", handlePointerDown, true);
  }, [isCalendarOpen]);

  const keep = () => {
    const taken = take();

    if (taken === null) return true;

    const typed = taken.trim();
    const day = typed === "" ? null : parseDate(typed, format);

    if (typed !== "" && day === null) {
      // Kept as typed, so it can be fixed.
      setDraft(taken);
      setIsInvalid(true);

      return false;
    }

    const value = day === null ? "" : formatDate(day, format);

    setIsInvalid(false);
    if (value !== field.value) fill(placed, { value });

    return true;
  };
  const stepKeys = useStepKeys(() => {
    const isKept = keep();

    if (!isKept) inputRef.current?.select();

    return isKept;
  });

  const pick = (day: CalendarDay) => {
    // A draft the calendar answers is dropped, not kept.
    take();
    setIsInvalid(false);
    setIsCalendarOpen(false);

    const value = formatDate(day, format);

    if (value !== field.value) fill(placed, { value });
    inputRef.current?.focus();
  };

  return (
    <span
      ref={wrapRef}
      className={styles.dateWrap}
      style={controlProps.style}
      data-invalid={isInvalid}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isCalendarOpen) {
          // Esc closes the calendar only, not the tool.
          event.stopPropagation();
          setIsCalendarOpen(false);
          inputRef.current?.focus();
        }
      }}
    >
      <input
        {...controlProps}
        ref={inputRef}
        className={styles.dateInput}
        style={{ fontSize: controlProps.style.fontSize }}
        type="text"
        value={draft ?? field.value}
        placeholder={field.hint === "" ? format : field.hint}
        spellCheck={false}
        autoComplete="off"
        aria-invalid={isInvalid}
        aria-haspopup="dialog"
        aria-expanded={isCalendarOpen}
        onChange={(event) => {
          setDraft(event.target.value);
          setIsCalendarOpen(false);
        }}
        onClick={(event) => {
          controlProps.onClick(event);
          setIsCalendarOpen(true);
        }}
        onBlur={keep}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            setIsCalendarOpen(false);
            if (keep()) step(1);
            else inputRef.current?.select();
          } else if (event.key === "ArrowDown" && isCalendarOpen) {
            event.preventDefault();
            calendarRef.current?.querySelector<HTMLButtonElement>("button[tabindex='0']")?.focus();
          } else {
            if (event.key === "Tab") setIsCalendarOpen(false);
            stepKeys(event);
          }
        }}
      />
      <button
        type="button"
        className={styles.calendarButton}
        tabIndex={-1}
        aria-label={t("openCalendar")}
        // The caret stays in the field.
        onMouseDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          setIsCalendarOpen((wasOpen) => !wasOpen);
          inputRef.current?.focus();
        }}
      >
        <CalendarBlankIcon aria-hidden />
      </button>
      {isInvalid && !isCalendarOpen && (
        <em className={styles.error} role="alert">
          {t("dateError", { format })}
        </em>
      )}
      {isCalendarOpen && (
        <div
          ref={calendarRef}
          className={styles.calendar}
          role="dialog"
          aria-label={t("calendar")}
          // At screen size whatever the zoom, under the field.
          style={{ scale: `${1 / scale}` }}
          onMouseDown={(event) => {
            // A click on a day keeps the caret where it is, so the field does not take what is typed first.
            event.preventDefault();
            event.stopPropagation();
          }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <Calendar
            value={field.value === "" ? null : parseDate(field.value, format)}
            today={todayOf(new Date())}
            locale={locale}
            firstWeekday={firstWeekdayOf(locale)}
            previousMonthLabel={t("previousMonth")}
            nextMonthLabel={t("nextMonth")}
            onPick={pick}
          />
        </div>
      )}
    </span>
  );
}
