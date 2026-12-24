import { useRef, useState, type CSSProperties, type KeyboardEvent, type SyntheticEvent } from "react";
import { useFormFieldLabel } from "@/entities/page-object/ui/FormFieldGraphic";
import type { FillStop, PlacedField } from "../model/fill-stops";
import { useFillActions } from "./use-fill-actions";
import { useFillStore } from "./use-fill-store";
import styles from "./FillLayer.module.scss";

/** With Auto size the text stays readable in a low field and never outgrows a tall one, in page units. */
const MIN_AUTO_SIZE = 6;
const MAX_AUTO_SIZE = 12;

/** The page under the controls must not see their pointer: it would select the field or start a drag. */
export const keepFromPage = (event: SyntheticEvent) => event.stopPropagation();

export interface FieldControlProps {
  placed: PlacedField;
  stop: FillStop;
  isCurrent: boolean;
}

/** What every control shares: its box on the page, the text size, and the marks for the current and required field. */
export function useControlProps({ placed, isCurrent }: FieldControlProps) {
  const { field } = placed;
  const store = useFillStore();
  const label = useFormFieldLabel(field);
  const fontSize = field.fontSize ?? Math.max(MIN_AUTO_SIZE, Math.min(MAX_AUTO_SIZE, field.height * 0.5));
  // A turned field turns its control about the box's centre, as the page draws it, so a field put upright on a
  // turned page is filled in upright.
  const transform = field.rotation === undefined ? undefined : `rotate(${field.rotation}deg)`;
  const style: CSSProperties = { left: field.position.x, top: field.position.y, width: field.width, height: field.height, fontSize, transform };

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
export function useStepKeys(leave: () => boolean = () => true) {
  const { step } = useFillActions();

  return (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab") return;

    event.preventDefault();
    if (leave()) step(event.shiftKey ? -1 : 1);
  };
}

/**
 * What is typed, before it reaches the document: kept when the caret leaves, as one undo step. Read through a ref, so
 * Tab and the blur that follows it keep it once.
 */
export function useDraft() {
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
