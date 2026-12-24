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
  /** Box of the text as it is painted on the canvas, covered while editing. */
  originalBounds: ObjectBounds | null;
}

/** Text that was just committed, shown read-only until the page canvas paints it. */
interface CommittingText {
  position: { x: number; y: number };
  fontSize: number;
  text: string;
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
  const isTurned = usePageTurn(pageId) !== 0;
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const t = useTranslations("addText");
  const [draft, setDraft] = useState<AddTextDraft | null>(null);
  const draftRef = useRef<AddTextDraft | null>(null);

  const pageWidth = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.width ?? 0);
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
      : buildAddTextPayload(pageId, currentDraft, pageWidth, (line) => measureInsertText(pageId, line, currentDraft.fontSize));

    if (currentDraft !== null && payload !== null) {
      holdUntilPainted(
        { position: currentDraft.position, fontSize: currentDraft.fontSize, text: currentDraft.text, originalBounds: null },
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
      { position: target.position, fontSize: target.fontSize, text: draftText, originalBounds: target.originalBounds },
      commitOwnTextEdit(
        { commitChange, notifyHostAboutEvent },
        {
          pageId: target.pageId,
          objectId: target.objectId,
          lineList: wrapTextToLines(trimmed, availableLineWidth(pageWidth, target.position.x), (line) =>
            measureInsertText(target.pageId, line, target.fontSize),
          ),
          position: target.position,
          fontSize: target.fontSize,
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

    // Text cannot stand upright on a turned page yet, so a turned page takes no new text; its text is still edited.
    if (isTurned) return;

    updateDraft(createDraft(toPagePoint(event)));
  };

  const styleFor = (position: { x: number; y: number }, fontSize: number) => ({
    left: position.x,
    top: position.y,
    fontSize,
  });

  const coverFor = (position: { x: number; y: number }, fontSize: number, bounds: ObjectBounds | null) =>
    bounds === null ? null : <TextCover position={position} width={bounds.width} height={bounds.height} fontSize={fontSize} />;

  const committingInputList = committingList.map(({ key, item }) => (
    <Fragment key={`committing-${key}`}>
      {coverFor(item.position, item.fontSize, item.originalBounds)}
      <AutoWidthInput
        readOnly
        tabIndex={-1}
        aria-hidden
        className={`${styles.input} ${styles.committing}`}
        style={styleFor(item.position, item.fontSize)}
        maxWidth={availableLineWidth(pageWidth, item.position.x)}
        value={item.text}
      />
    </Fragment>
  ));

  if (editTarget !== null && editTarget.pageId === pageId) {
    return (
      <>
        {committingInputList}
        {coverFor(editTarget.position, editTarget.fontSize, editTarget.originalBounds)}
        <AutoWidthInput
          autoFocus
          className={styles.input}
          style={styleFor(editTarget.position, editTarget.fontSize)}
          maxWidth={availableLineWidth(pageWidth, editTarget.position.x)}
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
          style={styleFor(draft.position, draft.fontSize)}
          maxWidth={availableLineWidth(pageWidth, draft.position.x)}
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
