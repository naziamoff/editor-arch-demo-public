import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useTranslations } from "use-intl";
import type { ObjectBounds } from "@editor/document/model/primitive";
import { AutoWidthInput } from "@editor/ui-kit/AutoWidthInput";
import { useCommitChange } from "@/entities/document/ui/use-commit-change";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useMeasureInsertText } from "@/entities/document/ui/use-measure-insert-text";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { usePageTurn } from "@/entities/document/ui/use-page-turn";
import { useActivatedObject } from "@/entities/selection/ui/use-activated-object";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { EDITOR_EVENTS } from "@/shared/events/event-catalog";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { usePendingList } from "@/shared/hooks/use-pending-list";
import { uprightRotationOf } from "@/shared/lib/page-turn";
import { availableLineWidth, wrapTextToLines } from "@/shared/lib/wrap-text-to-lines";
import { TextCover } from "@/shared/ui/TextCover";
import { commitNewText, commitOwnTextEdit } from "../model/commit-text";
import { buildAddTextPayload, createDraft, type AddTextDraft } from "../model/draft";
import styles from "./AddTextLayer.module.scss";
import { ADD_TEXT_TOOL_ID } from "./add-text-tool-id";

interface EditOwnTarget {
  pageId: string;
  objectId: string;
  position: { x: number; y: number };
  fontSize: number;
  initialText: string;
  /** Degrees clockwise about `position`, as the text was added. */
  rotation: number;
  /** Box of the text as it is painted on the canvas, covered while editing. */
  originalBounds: ObjectBounds | null;
}

/** Text that was just committed, shown read-only until the page canvas paints it. */
interface CommittingText {
  position: { x: number; y: number };
  fontSize: number;
  text: string;
  rotation: number;
  /** Set when an existing text was edited: its old glyphs stay covered until the repaint. */
  originalBounds: ObjectBounds | null;
}

export function AddTextLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(ADD_TEXT_TOOL_ID);
  const { activateTool } = useToolActions();
  const commitChange = useCommitChange();
  const measureInsertText = useMeasureInsertText();
  const [committingList, holdUntilPainted] = usePendingList<CommittingText>();
  const { selectObject, activateObject } = useSelectionActions();
  const pageIndex = usePageIndex(pageId);
  // New text on a turned page is turned back, so it reads upright as the page is shown.
  const newTextRotation = uprightRotationOf(usePageTurn(pageId));
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const t = useTranslations("addText");
  const [draft, setDraft] = useState<AddTextDraft | null>(null);
  const draftRef = useRef<AddTextDraft | null>(null);

  const pageWidth = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.width ?? 0);
  const pageHeight = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.height ?? 0);
  const pageSize = { width: pageWidth, height: pageHeight };
  const activatedObject = useActivatedObject();
  const processedActivationRef = useRef<typeof activatedObject>(null);
  const activatedOwnText = useDocumentValue((snapshot) => {
    if (activatedObject === null) return null;

    const pageObject = snapshot.pageById[activatedObject.pageId]?.objectList.find(
      (candidate) => candidate.id === activatedObject.objectId,
    );

    if (pageObject?.type !== "text") return null;

    const sessionAddedIdSet = snapshot.pageById[activatedObject.pageId]?.sessionAddedIdSet;

    return sessionAddedIdSet?.has(pageObject.id) === true ? pageObject : null;
  });
  const activatedBounds = useDocumentValue((snapshot) =>
    activatedObject === null ? null : (snapshot.pageById[activatedObject.pageId]?.boundsById[activatedObject.objectId] ?? null),
  );

  const [editTarget, setEditTargetState] = useState<EditOwnTarget | null>(null);
  const editTargetRef = useRef<EditOwnTarget | null>(null);
  const [editDraftText, setEditDraftTextState] = useState("");
  const editDraftTextRef = useRef("");

  // Refs mirror the state so a blur fired mid-handler never commits a stale closure twice.
  const setEditTarget = (nextTarget: EditOwnTarget | null) => {
    editTargetRef.current = nextTarget;
    setEditTargetState(nextTarget);
  };

  const setEditDraftText = (nextText: string) => {
    editDraftTextRef.current = nextText;
    setEditDraftTextState(nextText);
  };

  useEffect(() => {
    if (activatedObject === null || activatedObject.pageId !== pageId) return;
    if (processedActivationRef.current === activatedObject) return;
    if (activatedOwnText === null) return;

    processedActivationRef.current = activatedObject;
    // Text added in this session reopens for editing: the tool comes on with it, so the caret's page takes clicks.
    if (!isActive) activateTool(ADD_TEXT_TOOL_ID);
    setEditTarget({
      pageId: activatedObject.pageId,
      objectId: activatedOwnText.id,
      position: activatedOwnText.position,
      fontSize: activatedOwnText.fontSize,
      initialText: activatedOwnText.text,
      rotation: activatedOwnText.rotation ?? 0,
      originalBounds: activatedBounds,
    });
    setEditDraftText(activatedOwnText.text);
    notifyHostAboutEvent(EDITOR_EVENTS.text.editStarted, { pageIndex, origin: "added" });
  }, [activatedObject, activatedOwnText, activatedBounds, pageId, pageIndex, notifyHostAboutEvent, isActive, activateTool]);

  const updateDraft = (nextDraft: AddTextDraft | null) => {
    draftRef.current = nextDraft;
    setDraft(nextDraft);
  };

  const commitDraft = () => {
    const currentDraft = draftRef.current;
    const payload = currentDraft === null
      ? null
      : buildAddTextPayload(pageId, currentDraft, pageSize, (line) => measureInsertText(pageId, line, currentDraft.fontSize));

    if (currentDraft !== null && payload !== null) {
      holdUntilPainted(
        {
          position: currentDraft.position,
          fontSize: currentDraft.fontSize,
          text: currentDraft.text,
          rotation: currentDraft.rotation,
          originalBounds: null,
        },
        commitNewText({ commitChange, notifyHostAboutEvent }, payload, pageIndex),
      );
    }

    updateDraft(null);
  };

  const commitEdit = () => {
    const target = editTargetRef.current;
    const draftText = editDraftTextRef.current;

    if (target === null) return;

    const trimmed = draftText.trim();

    if (trimmed.length === 0 || trimmed === target.initialText) {
      setEditTarget(null);

      return;
    }

    holdUntilPainted(
      {
        position: target.position,
        fontSize: target.fontSize,
        text: draftText,
        rotation: target.rotation,
        originalBounds: target.originalBounds,
      },
      commitOwnTextEdit(
        { commitChange, notifyHostAboutEvent },
        {
          pageId: target.pageId,
          objectId: target.objectId,
          lineList: wrapTextToLines(trimmed, availableLineWidth(pageSize, target.position, target.rotation), (line) =>
            measureInsertText(target.pageId, line, target.fontSize),
          ),
          position: target.position,
          fontSize: target.fontSize,
          rotation: target.rotation,
        },
        pageIndex,
      ),
    );
    setEditTarget(null);
  };

  const cancelEdit = () => {
    setEditTarget(null);
  };

  const cancelDraft = () => {
    notifyHostAboutEvent(EDITOR_EVENTS.text.draftCancelled, { pageIndex, hadText: (draftRef.current?.text.trim() ?? "") !== "" });
    updateDraft(null);
  };

  const handleDraftKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") commitDraft();
    if (event.key === "Escape") cancelDraft();
  };

  const handleEditKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") commitEdit();
    if (event.key === "Escape") cancelEdit();
  };

  const handleMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;

    const objectUnder = document
      .elementsFromPoint(event.clientX, event.clientY)
      .find((element): element is HTMLElement => element instanceof HTMLElement && element.dataset.objectId !== undefined);

    const objectIdUnder = objectUnder?.dataset.objectId;

    if (objectIdUnder !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      commitDraft();
      selectObject({ pageId, objectId: objectIdUnder });
      activateObject({ pageId, objectId: objectIdUnder });

      return;
    }

    event.preventDefault();
    commitDraft();
    updateDraft(createDraft(toPagePoint(event), newTextRotation));
  };

  // Turned text turns about where it starts, as the writer draws it; the stylesheet puts the origin there.
  const styleFor = (position: { x: number; y: number }, fontSize: number, rotation: number) => ({
    left: position.x,
    top: position.y,
    fontSize,
    ...(rotation === 0 ? {} : { transform: `rotate(${rotation}deg)` }),
  });

  const coverFor = (position: { x: number; y: number }, fontSize: number, rotation: number, bounds: ObjectBounds | null) =>
    bounds === null ? null : (
      <TextCover position={position} width={bounds.width} height={bounds.height} fontSize={fontSize} rotation={rotation} />
    );

  const committingInputList = committingList.map(({ key, item }) => (
    <Fragment key={`committing-${key}`}>
      {coverFor(item.position, item.fontSize, item.rotation, item.originalBounds)}
      <AutoWidthInput
        readOnly
        tabIndex={-1}
        aria-hidden
        className={`${styles.input} ${styles.committing}`}
        style={styleFor(item.position, item.fontSize, item.rotation)}
        maxWidth={availableLineWidth(pageSize, item.position, item.rotation)}
        value={item.text}
      />
    </Fragment>
  ));

  if (editTarget !== null && editTarget.pageId === pageId) {
    return (
      <>
        {committingInputList}
        {coverFor(editTarget.position, editTarget.fontSize, editTarget.rotation, editTarget.originalBounds)}
        <AutoWidthInput
          autoFocus
          className={styles.input}
          style={styleFor(editTarget.position, editTarget.fontSize, editTarget.rotation)}
          maxWidth={availableLineWidth(pageSize, editTarget.position, editTarget.rotation)}
          value={editDraftText}
          placeholder={t("placeholder")}
          onChange={(event) => setEditDraftText(event.target.value)}
          onBlur={commitEdit}
          onKeyDown={handleEditKeyDown}
        />
      </>
    );
  }

  if (!isActive) return <>{committingInputList}</>;

  return (
    <div className={styles.layer} data-layer="add-text" onMouseDown={handleMouseDown}>
      {committingInputList}
      {draft !== null && (
        <AutoWidthInput
          autoFocus
          className={styles.input}
          style={styleFor(draft.position, draft.fontSize, draft.rotation)}
          maxWidth={availableLineWidth(pageSize, draft.position, draft.rotation)}
          value={draft.text}
          placeholder={t("placeholder")}
          onChange={(event) => updateDraft({ ...draft, text: event.target.value })}
          onBlur={commitDraft}
          onKeyDown={handleDraftKeyDown}
        />
      )}
    </div>
  );
}
