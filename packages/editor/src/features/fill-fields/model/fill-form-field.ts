import type { FormFieldKind } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { clearFormChange, EMPTY_FILL, fillFormFieldChange, type FieldFill } from "./fill-changes";
import type { FillStop, PlacedField } from "./fill-stops";

interface FillDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** Whether the fill leaves the field empty: the host hears a clearing apart from a filling. */
const isEmptyFill = (fill: FieldFill) => (fill.value ?? "") === "" && fill.checked !== true && (fill.signature ?? null) === null;

/** One field filled in or emptied: one undo step, one event that says of what kind, never what. */
export async function fillFormField({ commitChange, notifyHostAboutEvent }: FillDeps, { pageId, field }: PlacedField, fill: FieldFill) {
  await commitChange(fillFormFieldChange, { fillList: [{ pageId, objectId: field.id, fill }] });
  notifyHostAboutEvent(EDITOR_EVENTS.fillIn.fieldFilled, { fieldKind: field.fieldKind, isEmpty: isEmptyFill(fill) });
}

/** The button picked, and the others of its group unpicked, as one step. */
export async function pickRadioButton({ commitChange, notifyHostAboutEvent }: FillDeps, stop: FillStop, picked: PlacedField) {
  const fillList = stop.fieldList.map(({ pageId, field }) => ({ pageId, objectId: field.id, fill: { checked: field.id === picked.field.id } }));

  await commitChange(fillFormFieldChange, { fillList });
  notifyHostAboutEvent(EDITOR_EVENTS.fillIn.fieldFilled, { fieldKind: "radio" satisfies FormFieldKind, isEmpty: false });
}

/** Clear all: every filled field emptied, as one step. Nothing happens when nothing is filled in. */
export async function clearForm({ commitChange, notifyHostAboutEvent }: FillDeps, stopList: readonly FillStop[]) {
  const filledList = stopList
    .flatMap((stop) => stop.fieldList)
    .filter(({ field }) => field.value !== "" || field.checked || field.signature !== null);

  if (filledList.length === 0) return;

  await commitChange(clearFormChange, { fillList: filledList.map(({ pageId, field }) => ({ pageId, objectId: field.id, fill: EMPTY_FILL })) });
  notifyHostAboutEvent(EDITOR_EVENTS.fillIn.formCleared, { fieldCount: filledList.length });
}
