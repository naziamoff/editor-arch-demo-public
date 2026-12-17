import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Point } from "@editor/document/model/primitive";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { InkGraphic } from "@/entities/page-object/ui/InkGraphic";
import { appendPoint, buildInkFields } from "../model/build-stroke";
import { commitInk, eraseInk } from "../model/commit-ink";
import { findInkAt } from "../model/find-ink-at";
import { DRAW_TOOL_ID } from "./draw-tool-id";
import { useDrawSettings } from "./use-draw-settings";
import styles from "./DrawLayer.module.scss";

/** The pointer events a move carries: a fast stroke reports several points per frame. */
function coalescedOf(event: PointerEvent<HTMLDivElement>): { clientX: number; clientY: number }[] {
  const coalescedList = event.nativeEvent.getCoalescedEvents?.() ?? [];

  return coalescedList.length > 0 ? coalescedList : [event];
}

/** While the draw tool is active: each press-drag-release is one stroke, or, with the eraser, removes whole strokes. */
export function DrawLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(DRAW_TOOL_ID);
  const settings = useDrawSettings();
  const objectList = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.objectList);
  const submitChange = useSubmitChange();
  const pageIndex = usePageIndex(pageId);
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  // The stroke lives in a ref while drawing; the preview catches up once per frame.
  const strokeRef = useRef<Point[] | null>(null);
  const frameRef = useRef<number | null>(null);
  const erasedIdSetRef = useRef<Set<string> | null>(null);
  const [preview, setPreview] = useState<Point[] | null>(null);

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
  }, []);

  if (!isActive) {
    return null;
  }

  const { mode } = settings;

  const eraseAt = (point: Point) => {
    const ink = findInkAt(objectList ?? [], point);
    const erasedIdSet = erasedIdSetRef.current;

    if (ink === null || erasedIdSet === null || erasedIdSet.has(ink.id)) return;

    erasedIdSet.add(ink.id);
    fireAndForget(() => eraseInk({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, objectId: ink.id }, pageIndex));
  };

  const showStroke = () => {
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      setPreview(strokeRef.current);
    });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const point = toPagePoint(event);

    event.currentTarget.setPointerCapture(event.pointerId);

    if (mode === "eraser") {
      erasedIdSetRef.current = new Set();
      eraseAt(point);

      return;
    }

    strokeRef.current = [point];
    showStroke();
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (mode === "eraser") {
      if (erasedIdSetRef.current !== null) eraseAt(toPagePoint(event));

      return;
    }

    if (strokeRef.current === null) return;

    for (const sample of coalescedOf(event)) {
      strokeRef.current = appendPoint(strokeRef.current, toPagePoint(sample));
    }

    showStroke();
  };

  const handlePointerUp = () => {
    erasedIdSetRef.current = null;

    const pointList = strokeRef.current;

    strokeRef.current = null;
    setPreview(null);

    if (pointList === null || mode === "eraser") return;

    fireAndForget(
      () => commitInk({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, ink: buildInkFields(mode, settings, pointList) }, pageIndex),
    );
  };

  const previewInk = preview === null || mode === "eraser" ? null : buildInkFields(mode, settings, preview);

  return (
    <div
      className={styles.layer}
      data-layer="draw"
      data-mode={mode}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {previewInk !== null && (
        <div className={styles.preview} style={{ left: previewInk.position.x, top: previewInk.position.y }}>
          <InkGraphic ink={previewInk} />
        </div>
      )}
    </div>
  );
}
