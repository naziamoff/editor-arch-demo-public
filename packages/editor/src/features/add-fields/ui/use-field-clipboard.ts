import { useEffect, useRef, type RefObject } from "react";
import type { FormFieldObject, PageId } from "@editor/document/model/primitive";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useCurrentPageId } from "@/entities/viewport/ui/use-current-page-id";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { isTextEntryTag } from "@/shared/lib/is-text-entry-tag";
import { cutFormField, pasteFormField } from "../model/change-form-field";
import { FIELD_CLIP_TYPE, isPlaceInView, pastePosition, pastedFormField } from "../model/field-clip";
import { keepShownTurn } from "../model/shown-frame";
import { useAddFieldsStore } from "./use-add-fields-store";
import { useInsertFormField } from "./use-insert-form-field";
import { visiblePartOfPage } from "./visible-part-of-page";

/**
 * A clipboard event for the page rather than for something else: not handled yet, not from a box the user types in,
 * and not while text is selected, which the browser copies as usual.
 */
function isForThePage(event: ClipboardEvent): boolean {
  const target = event.target instanceof HTMLElement ? event.target.tagName : null;
  const selection = document.getSelection();

  return !event.defaultPrevented && event.clipboardData !== null && !isTextEntryTag(target) && (selection === null || selection.isCollapsed);
}

/** The editor's surface around `anchor`, where its pages are; the whole document as a last resort. */
function scopeOf(anchor: RefObject<HTMLElement | null>): ParentNode {
  return anchor.current?.closest("[data-surface]") ?? document;
}

/** Copy and Cut (⌘C / ⌘X, or the browser's menu) take the selected field; Cut also takes it off the page. */
export function useCopyFormField(pageId: PageId, field: FormFieldObject) {
  const addFieldsStore = useAddFieldsStore();
  const readSnapshot = useReadDocumentSnapshot();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const { clearSelection } = useSelectionActions();
  // The field as it is now, without listening anew on every change of it.
  const fieldRef = useRef(field);

  fieldRef.current = field;

  useEffect(() => {
    const handleCopy = (event: ClipboardEvent) => {
      if (!isForThePage(event)) return;

      const current = fieldRef.current;
      const clip = { id: `${current.id}:${Date.now().toString(36)}`, pageId, field: current };

      addFieldsStore.getState().keepClip(clip);
      event.clipboardData?.setData(FIELD_CLIP_TYPE, clip.id);
      event.preventDefault();

      if (event.type !== "cut") return;

      clearSelection();
      fireAndForget(() =>
        cutFormField(
          { commitChange: submitChange, notifyHostAboutEvent },
          { pageId, objectId: current.id },
          { pageIndex: readSnapshot().pageIdList.indexOf(pageId), fieldKind: current.fieldKind },
        ),
      );
    };

    document.addEventListener("copy", handleCopy);
    document.addEventListener("cut", handleCopy);

    return () => {
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("cut", handleCopy);
    };
  }, [addFieldsStore, readSnapshot, submitChange, notifyHostAboutEvent, fireAndForget, clearSelection, pageId]);
}

/**
 * Paste (⌘V, or the browser's menu) puts the copied field back: on its own page at its place while that is on
 * screen, else in the middle of what shows of the current page. The new field is selected. `anchor` is any element
 * inside the editor, to find its pages by.
 */
export function usePasteFormField(anchor: RefObject<HTMLElement | null>) {
  const addFieldsStore = useAddFieldsStore();
  const readSnapshot = useReadDocumentSnapshot();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const currentPageId = useCurrentPageId();
  const { insertAndSelect, nextOrdinalOf } = useInsertFormField();

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const clip = addFieldsStore.getState().clip;

      if (clip === null || !isForThePage(event) || event.clipboardData?.getData(FIELD_CLIP_TYPE) !== clip.id) return;

      const snapshot = readSnapshot();
      const scope = scopeOf(anchor);
      const visibleOf = (pageId: PageId) => {
        const page = snapshot.pageById[pageId];

        return page === undefined ? null : visiblePartOfPage(scope, pageId, page);
      };
      const isOwnPageHere = snapshot.pageById[clip.pageId] !== undefined && isPlaceInView(clip.field, visibleOf(clip.pageId));
      const pageId = isOwnPageHere ? clip.pageId : currentPageId;
      const page = pageId === null ? undefined : snapshot.pageById[pageId];

      if (pageId === null || page === undefined) return;

      event.preventDefault();

      // A field looks on the page it is pasted on as it looked where it was copied, whatever the two pages' turns.
      const clipField = keepShownTurn(clip.field, snapshot.pageById[clip.pageId]?.turn ?? 0, page.turn);
      const takenList = page.objectList.filter((pageObject) => pageObject.type === "form-field").map((pageObject) => pageObject.position);
      const position = pastePosition(clipField, visibleOf(pageId), takenList, page, page.turn);
      const allObjectList = snapshot.pageIdList.flatMap((id) => snapshot.pageById[id]?.objectList ?? []);
      const field = pastedFormField(clipField, position, allObjectList, nextOrdinalOf(clipField.fieldKind));

      insertAndSelect(pageId, () =>
        pasteFormField(
          { commitChange: submitChange, notifyHostAboutEvent },
          { pageId, field },
          { pageIndex: snapshot.pageIdList.indexOf(pageId) },
        ),
      );
    };

    document.addEventListener("paste", handlePaste);

    return () => document.removeEventListener("paste", handlePaste);
  }, [addFieldsStore, readSnapshot, submitChange, notifyHostAboutEvent, currentPageId, insertAndSelect, nextOrdinalOf, anchor]);
}
