import { useMemo, useState, type PointerEvent } from "react";
import { measureCharOffsets } from "@/entities/document/lib/measure-char-offsets";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { usePresetColor } from "@/entities/tool-preset/ui/use-preset-color";
import { usePresetColorIndex } from "@/entities/tool-preset/ui/use-preset-color-index";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { commitHighlightText } from "../model/commit-highlight-text";
import { CARET_START_TOLERANCE, caretAt, toSelectionRectList, toTextRunList, type TextCaret } from "../model/text-range";
import { HIGHLIGHT_TEXT_TOOL_ID } from "./highlight-text-tool-id";
import styles from "./HighlightTextLayer.module.scss";

interface Selection {
  anchor: TextCaret;
  focus: TextCaret;
}

export function HighlightTextLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(HIGHLIGHT_TEXT_TOOL_ID);
  const page = useDocumentValue((snapshot) => snapshot.pageById[pageId]);
  const submitChange = useSubmitChange();
  const pageIndex = usePageIndex(pageId);
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const color = usePresetColor("highlighter");
  const colorIndex = usePresetColorIndex("highlighter");
  const [selection, setSelection] = useState<Selection | null>(null);
  const runList = useMemo(
    () => (page === undefined ? [] : toTextRunList(page.objectList, page.boundsById, measureCharOffsets)),
    [page],
  );

  if (!isActive) {
    return null;
  }

  const rectList = selection === null ? [] : toSelectionRectList(runList, selection.anchor, selection.focus);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Like selecting text: the press has to land on (or right next to) text.
    const anchor = caretAt(toPagePoint(event), runList, CARET_START_TOLERANCE);

    if (anchor !== null) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setSelection({ anchor, focus: anchor });
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const focus = selection === null ? null : caretAt(toPagePoint(event), runList);

    if (selection !== null && focus !== null) {
      setSelection({ ...selection, focus });
    }
  };

  const handlePointerUp = () => {
    setSelection(null);

    if (rectList.length > 0) {
      fireAndForget(
        () => commitHighlightText({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, rectList, color }, { pageIndex, colorIndex }),
      );
    }
  };

  return (
    <div
      className={styles.layer}
      data-layer="highlight-text"
      data-selecting={selection !== null}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {rectList.map((rect) => (
        <div
          key={`${rect.position.x}:${rect.position.y}`}
          className={styles.preview}
          style={{
            left: rect.position.x,
            top: rect.position.y,
            width: rect.width,
            height: rect.height,
            transform: rect.rotation === undefined ? undefined : `rotate(${rect.rotation}deg)`,
            backgroundColor: color,
          }}
        />
      ))}
    </div>
  );
}
