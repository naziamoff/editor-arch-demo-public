import { SignatureIcon } from "@phosphor-icons/react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { useTranslations } from "use-intl";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { stopIndexOf } from "../model/fill-stops";
import { DateControl } from "./DateControl";
import { keepFromPage, useControlProps, useDraft, useStepKeys, type FieldControlProps } from "./field-control";
import { FILL_FIELDS_TOOL_ID } from "./fill-fields-tool-id";
import { useFillActions } from "./use-fill-actions";
import { useFillState, useFillStore } from "./use-fill-store";
import { useFillStops } from "./use-fill-stops";
import styles from "./FillLayer.module.scss";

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
