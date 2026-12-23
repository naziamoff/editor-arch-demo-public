import { SignatureIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type SyntheticEvent } from "react";
import { useTranslations } from "use-intl";
import { useFormFieldLabel } from "@/entities/page-object/ui/FormFieldGraphic";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { DEFAULT_DATE_FORMAT, formatDate, parseDate } from "@/shared/lib/date-format";
import { stopIndexOf, type FillStop, type PlacedField } from "../model/fill-stops";
import { FILL_FIELDS_TOOL_ID } from "./fill-fields-tool-id";
import { useFillActions } from "./use-fill-actions";
import { useFillState, useFillStore } from "./use-fill-store";
import { useFillStops } from "./use-fill-stops";
import styles from "./FillLayer.module.scss";

/** With Auto size the text stays readable in a low field and never outgrows a tall one, in page units. */
const MIN_AUTO_SIZE = 6;
const MAX_AUTO_SIZE = 12;

/** Closer than this to the scroll area's top or bottom, in pixels, and the field counts as out of view. */
const EDGE_MARGIN_PX = 80;

/** Scrolls the field to the middle of the editor's scroll area, unless it is already well inside it. */
function bringIntoView(element: HTMLElement): void {
  const scroller = element.closest<HTMLElement>("[data-page-scroller]");

  if (scroller === null) return;

  const box = element.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();

  if (box.top >= view.top + EDGE_MARGIN_PX && box.bottom <= view.bottom - EDGE_MARGIN_PX && box.left >= view.left && box.right <= view.right) return;

  const isReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  element.scrollIntoView({ block: "center", inline: "nearest", behavior: isReducedMotion ? "auto" : "smooth" });
}

/** The page under the controls must not see their pointer: it would select the field or start a drag. */
const keepFromPage = (event: SyntheticEvent) => event.stopPropagation();

/** While Fill in is active: a control over each field of the page, where the reader fills it in. */
export function FillLayer({ pageId }: PageLayerProps) {
  const isActive = useIsToolActive(FILL_FIELDS_TOOL_ID);

  return isActive ? <FillControls pageId={pageId} /> : null;
}

function FillControls({ pageId }: { pageId: string }) {
  const stopList = useFillStops();
  const currentFieldId = useFillState((state) => state.currentFieldId);
  const focusRequest = useFillState((state) => state.focusRequest);
  const layerRef = useRef<HTMLDivElement>(null);
  const currentStop = stopList[stopIndexOf(stopList, currentFieldId)];

  useEffect(() => {
    if (focusRequest === null) return;

    const element = layerRef.current?.querySelector<HTMLElement>(`[data-fill-field="${focusRequest.fieldId}"]`);

    if (element === null || element === undefined) return;

    element.focus({ preventScroll: true });
    bringIntoView(element);
  }, [focusRequest]);

  return (
    <div ref={layerRef} className={styles.layer}>
      {stopList.flatMap((stop) =>
        stop.fieldList
          .filter((placed) => placed.pageId === pageId)
          .map((placed) => <FieldControl key={placed.field.id} placed={placed} stop={stop} isCurrent={stop === currentStop} />),
      )}
    </div>
  );
}

interface FieldControlProps {
  placed: PlacedField;
  stop: FillStop;
  isCurrent: boolean;
}

/** What every control shares: its box on the page, the text size, and the marks for the current and required field. */
function useControlProps({ placed, isCurrent }: FieldControlProps) {
  const { field } = placed;
  const store = useFillStore();
  const label = useFormFieldLabel(field);
  const fontSize = field.fontSize ?? Math.max(MIN_AUTO_SIZE, Math.min(MAX_AUTO_SIZE, field.height * 0.5));
  const style: CSSProperties = { left: field.position.x, top: field.position.y, width: field.width, height: field.height, fontSize };

  return {
    "className": styles.control,
    style,
    "data-fill-field": field.id,
    "data-field-kind": field.fieldKind,
    "data-current": isCurrent,
    "data-required": field.required,
    "aria-label": label,
    "aria-required": field.required,
    "onMouseDown": keepFromPage,
    "onPointerDown": keepFromPage,
    "onClick": keepFromPage,
    "onFocus": () => store.getState().setCurrent(field.id),
  };
}

/**
 * Tab and Shift+Tab go to the next stop and back, in reading order rather than the page's; `leave` keeps what was
 * typed first and says whether the caret may go.
 */
function useStepKeys(leave: () => boolean = () => true) {
  const { step } = useFillActions();

  return (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab") return;

    event.preventDefault();
    if (leave()) step(event.shiftKey ? -1 : 1);
  };
}

function FieldControl(props: FieldControlProps) {
  switch (props.placed.field.fieldKind) {
    case "text":
      return <TextControl {...props} />;
    case "date":
      return <DateControl {...props} />;
    case "dropdown":
      return <DropdownControl {...props} />;
    case "checkbox":
      return <CheckBoxControl {...props} />;
    case "radio":
      return <RadioControl {...props} />;
    case "signature":
      return <SignatureControl {...props} />;
  }
}

/**
 * What is typed, before it reaches the document: kept when the caret leaves, as one undo step. Read through a ref, so
 * Tab and the blur that follows it keep it once.
 */
function useDraft() {
  const [draft, setDraftState] = useState<string | null>(null);
  const draftRef = useRef<string | null>(null);

  const setDraft = (next: string | null) => {
    draftRef.current = next;
    setDraftState(next);
  };

  return {
    draft,
    setDraft,
    /** The draft, now no longer one; null when nothing was typed. */
    take: () => {
      const taken = draftRef.current;

      setDraft(null);

      return taken;
    },
  };
}

function TextControl(props: FieldControlProps) {
  const { placed } = props;
  const { field } = placed;
  const controlProps = useControlProps(props);
  const { fill, step } = useFillActions();
  const { draft, setDraft, take } = useDraft();
  const keep = () => {
    const taken = take();

    if (taken === null) return true;

    const value = field.multiline ? taken.replace(/\s+$/, "") : taken.trim();

    if (value !== field.value) fill(placed, { value });

    return true;
  };
  const stepKeys = useStepKeys(keep);
  const common = {
    ...controlProps,
    value: draft ?? field.value,
    placeholder: field.hint,
    spellCheck: false,
    autoComplete: "off",
    onChange: (event: { target: { value: string } }) => setDraft(event.target.value),
    onBlur: keep,
  };

  if (field.multiline) return <textarea {...common} onKeyDown={stepKeys} />;

  return (
    <input
      {...common}
      type="text"
      onKeyDown={(event) => {
        // Enter on one line is done with the field.
        if (event.key === "Enter") {
          event.preventDefault();
          keep();
          step(1);
        } else stepKeys(event);
      }}
    />
  );
}

/** A day typed in any way the format reads, written back in the format; what is not a day stays, marked, until fixed. */
function DateControl(props: FieldControlProps) {
  const t = useTranslations("fillFields");
  const { placed } = props;
  const { field } = placed;
  const format = field.dateFormat ?? DEFAULT_DATE_FORMAT;
  const controlProps = useControlProps(props);
  const { fill, step } = useFillActions();
  const { draft, setDraft, take } = useDraft();
  const [isInvalid, setIsInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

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

  return (
    <span className={styles.dateWrap} style={controlProps.style} data-invalid={isInvalid}>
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
        onChange={(event) => setDraft(event.target.value)}
        onBlur={keep}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (keep()) step(1);
            else inputRef.current?.select();
          } else stepKeys(event);
        }}
      />
      {isInvalid && (
        <em className={styles.error} role="alert">
          {t("dateError", { format })}
        </em>
      )}
    </span>
  );
}

function DropdownControl(props: FieldControlProps) {
  const t = useTranslations("fillFields");
  const { placed } = props;
  const { field } = placed;
  const controlProps = useControlProps(props);
  const { fill } = useFillActions();
  const stepKeys = useStepKeys();
  const optionList = [...new Set(field.optionList.map((option) => option.trim()).filter((option) => option !== ""))];

  return (
    <select {...controlProps} value={field.value} onChange={(event) => fill(placed, { value: event.target.value })} onKeyDown={stepKeys}>
      {/* Nothing picked yet; a required list can be left empty too, until Finish asks for it. */}
      <option value="">{field.hint === "" ? t("choose") : field.hint}</option>
      {optionList.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

function CheckBoxControl(props: FieldControlProps) {
  const { placed } = props;
  const controlProps = useControlProps(props);
  const { fill } = useFillActions();
  const stepKeys = useStepKeys();

  return (
    <button
      {...controlProps}
      type="button"
      role="checkbox"
      aria-checked={placed.field.checked}
      onClick={(event) => {
        keepFromPage(event);
        fill(placed, { checked: !placed.field.checked });
      }}
      onKeyDown={stepKeys}
    />
  );
}

/** A button of a group: picking it unpicks the others; the arrows go round the group, picking as they go. */
function RadioControl(props: FieldControlProps) {
  const { placed, stop } = props;
  const controlProps = useControlProps(props);
  const { pick } = useFillActions();
  const store = useFillStore();
  const stepKeys = useStepKeys();

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];

    if (by === undefined) {
      stepKeys(event);

      return;
    }

    event.preventDefault();

    const index = stop.fieldList.findIndex(({ field }) => field.id === placed.field.id);
    const next = stop.fieldList[(index + by + stop.fieldList.length) % stop.fieldList.length];

    if (next === undefined) return;

    pick(stop, next);
    store.getState().goTo(next.field.id);
  };

  return (
    <button
      {...controlProps}
      type="button"
      role="radio"
      aria-checked={placed.field.checked}
      // One stop for the group: the picked button, or the first, takes Tab.
      tabIndex={placed.field.checked || (!stop.fieldList.some(({ field }) => field.checked) && stop.fieldList[0] === placed) ? 0 : -1}
      onClick={(event) => {
        keepFromPage(event);
        if (!placed.field.checked) pick(stop, placed);
      }}
      onKeyDown={handleKeyDown}
    />
  );
}

/** Signs with the signature made while filling in, or makes one first; a signed field opens the dialog for another. */
function SignatureControl(props: FieldControlProps) {
  const t = useTranslations("fillFields");
  const { placed } = props;
  const { field } = placed;
  const controlProps = useControlProps(props);
  const { fill } = useFillActions();
  const store = useFillStore();
  const stepKeys = useStepKeys();

  const sign = () => {
    const saved = store.getState().savedSignature;

    if (saved !== null && field.signature === null) fill(placed, { signature: saved.drawing });
    else store.getState().startSigning(placed);
  };

  return (
    <button
      {...controlProps}
      type="button"
      data-signed={field.signature !== null}
      onClick={(event) => {
        keepFromPage(event);
        sign();
      }}
      onKeyDown={stepKeys}
    >
      {field.signature === null && (
        <>
          <SignatureIcon aria-hidden className={styles.signIcon} />
          {t("signHere")}
        </>
      )}
    </button>
  );
}
