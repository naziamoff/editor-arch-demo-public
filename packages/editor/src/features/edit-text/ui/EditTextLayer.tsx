import { Fragment, useEffect, useRef, type KeyboardEvent } from "react";
import { useTranslations } from "use-intl";
import { useStore } from "zustand";
import { AutoWidthInput } from "@editor/ui-kit/AutoWidthInput";
import { useCommitChange } from "@/entities/document/ui/use-commit-change";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { useActivatedObject } from "@/entities/selection/ui/use-activated-object";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { EDITOR_EVENTS } from "@/shared/events/event-catalog";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { usePendingList } from "@/shared/hooks/use-pending-list";
import { availableLineWidth } from "@/shared/lib/wrap-text-to-lines";
import { TextCover } from "@/shared/ui/TextCover";
import { commitTextEdit } from "../model/commit-edit";
import type { EditTextTarget } from "../model/edit-text-store";
import styles from "./EditTextLayer.module.scss";
import { useEditTextStore } from "./use-edit-text-store";

interface CommittingEdit {
  target: EditTextTarget;
  text: string;
}

export function EditTextLayer({ pageId }: PageLayerProps) {
  const editTextStore = useEditTextStore();
  const target = useStore(editTextStore, (state) => state.target);
  const draftText = useStore(editTextStore, (state) => state.draftText);
  const commitChange = useCommitChange();
  const [committingList, holdUntilPainted] = usePendingList<CommittingEdit>();
  const pageIndex = usePageIndex(pageId);
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const t = useTranslations("editText");
  const activatedObject = useActivatedObject();
  const processedActivationRef = useRef<typeof activatedObject>(null);

  const activatedTextObject = useDocumentValue((snapshot) => {
    if (activatedObject === null) {
      return null;
    }

    const pageObject = snapshot.pageById[activatedObject.pageId]?.objectList.find(
      (candidate) => candidate.id === activatedObject.objectId,
    );

    if (pageObject?.type !== "text") return null;

    const sessionAddedIdSet = snapshot.pageById[activatedObject.pageId]?.sessionAddedIdSet;

    return sessionAddedIdSet?.has(pageObject.id) === true ? null : pageObject;
  });
  const activatedBounds = useDocumentValue((snapshot) =>
    activatedObject === null ? null : (snapshot.pageById[activatedObject.pageId]?.boundsById[activatedObject.objectId] ?? null),
  );

  useEffect(() => {
    if (activatedObject === null || activatedObject.pageId !== pageId) {
      return;
    }

    if (processedActivationRef.current === activatedObject) {
      return;
    }

    if (activatedTextObject === null) {
      return;
    }

    processedActivationRef.current = activatedObject;
    editTextStore.getState().startEditing(
      {
        pageId: activatedObject.pageId,
        objectId: activatedTextObject.id,
        position: activatedTextObject.position,
        fontSize: activatedTextObject.fontSize,
        rotation: activatedTextObject.rotation ?? 0,
        originalBounds: activatedBounds,
      },
      activatedTextObject.text,
    );
    notifyHostAboutEvent(EDITOR_EVENTS.text.editStarted, { pageIndex, origin: "file" });
  }, [activatedObject, activatedTextObject, activatedBounds, pageId, pageIndex, editTextStore, notifyHostAboutEvent]);

  const pageWidth = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.width ?? 0);
  const pageHeight = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.height ?? 0);
  const pageSize = { width: pageWidth, height: pageHeight };

  const commit = () => {
    const { target: currentTarget, initialText, draftText: currentDraft } = editTextStore.getState();

    if (currentTarget === null) {
      return;
    }

    const trimmed = currentDraft.trim();

    if (trimmed.length === 0 || trimmed === initialText) {
      editTextStore.getState().stopEditing();

      return;
    }

    // Swap the input for a read-only copy in the same render, and keep it until the canvas shows the edit.
    holdUntilPainted(
      { target: currentTarget, text: currentDraft },
      commitTextEdit(
        { commitChange, notifyHostAboutEvent },
        { pageId: currentTarget.pageId, objectId: currentTarget.objectId, text: trimmed },
        pageIndex,
      ),
    );
    editTextStore.getState().stopEditing();
  };

  const cancel = () => {
    editTextStore.getState().stopEditing();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      commit();
    }

    if (event.key === "Escape") {
      cancel();
    }
  };

  // Turned text turns about where it starts, as the file draws it; the stylesheet puts the origin there.
  const styleFor = (editTarget: EditTextTarget) => ({
    left: editTarget.position.x,
    top: editTarget.position.y,
    fontSize: editTarget.fontSize,
    ...(editTarget.rotation === 0 ? {} : { transform: `rotate(${editTarget.rotation}deg)` }),
  });

  const coverFor = (editTarget: EditTextTarget) =>
    editTarget.originalBounds === null ? null : (
      <TextCover
        position={editTarget.position}
        width={editTarget.originalBounds.width}
        height={editTarget.originalBounds.height}
        fontSize={editTarget.fontSize}
        rotation={editTarget.rotation}
      />
    );

  return (
    <>
      {committingList.map(({ key, item }) => (
        <Fragment key={key}>
          {coverFor(item.target)}
          <AutoWidthInput
            readOnly
            tabIndex={-1}
            aria-hidden
            className={`${styles.input} ${styles.committing}`}
            style={styleFor(item.target)}
            maxWidth={availableLineWidth(pageSize, item.target.position, item.target.rotation)}
            value={item.text}
          />
        </Fragment>
      ))}
      {target !== null && target.pageId === pageId && coverFor(target)}
      {target !== null && target.pageId === pageId && (
        <AutoWidthInput
          autoFocus
          className={styles.input}
          style={styleFor(target)}
          maxWidth={availableLineWidth(pageSize, target.position, target.rotation)}
          value={draftText}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          onChange={(event) => editTextStore.getState().updateText(event.target.value)}
          onBlur={commit}
          onKeyDown={handleKeyDown}
        />
      )}
    </>
  );
}
