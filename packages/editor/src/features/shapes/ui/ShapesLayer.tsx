import { useState, type PointerEvent } from "react";
import { useTranslations } from "use-intl";
import type { Point, ShapeKind } from "@editor/document/model/primitive";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { usePageTurn } from "@/entities/document/ui/use-page-turn";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import type { MessageKey } from "@/shared/i18n/messages";
import { uprightTransformOf } from "@/shared/lib/page-turn";
import { ShapeGraphic } from "@/entities/page-object/ui/ShapeGraphic";
import { buildShapeFields, clickEnds, constrainEnd } from "../model/build-shape";
import { commitShape } from "../model/commit-shape";
import { SHAPES_TOOL_ID } from "./shapes-tool-id";
import { useShapeSettings } from "./use-shape-settings";
import styles from "./ShapesLayer.module.scss";

/** A press that moves less than this on screen is a click: it adds a shape of the default size. */
const CLICK_MAX_DISTANCE_PX = 4;

const CURSOR_TIP_KEY: Record<ShapeKind, MessageKey<"shapes">> = {
  rect: "cursorTip.rect",
  ellipse: "cursorTip.ellipse",
  line: "cursorTip.line",
  arrow: "cursorTip.arrow",
};

interface Drag {
  from: Point;
  to: Point;
  isConstrained: boolean;
}

/** While the shapes tool is active: drag to draw a shape (Shift for a square, a circle or 45° lines), click for a default one. */
export function ShapesLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(SHAPES_TOOL_ID);
  const settings = useShapeSettings();
  const submitChange = useSubmitChange();
  const pageIndex = usePageIndex(pageId);
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const scale = useScale();
  const turn = usePageTurn(pageId);
  const t = useTranslations("shapes");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hoverPoint, setHoverPoint] = useState<Point | null>(null);

  if (!isActive) {
    return null;
  }

  const endOf = ({ from, to, isConstrained }: Drag) =>
    isConstrained ? constrainEnd(settings.shapeKind, from, to) : to;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const from = toPagePoint(event);

    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ from, to: from, isConstrained: event.shiftKey });
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const point = toPagePoint(event);

    setHoverPoint(point);

    if (drag !== null) setDrag({ ...drag, to: point, isConstrained: event.shiftKey });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;

    const finished = { ...drag, to: toPagePoint(event), isConstrained: event.shiftKey };
    const isClick = Math.hypot(finished.to.x - finished.from.x, finished.to.y - finished.from.y) * scale < CLICK_MAX_DISTANCE_PX;
    const { from, to } = isClick ? clickEnds(settings.shapeKind, finished.from, turn) : { from: finished.from, to: endOf(finished) };

    setDrag(null);
    fireAndForget(
      () => commitShape(
        { commitChange: submitChange, notifyHostAboutEvent },
        { pageId, shape: buildShapeFields(settings, from, to) },
        { pageIndex, isClick },
      ),
    );
  };

  const preview = drag === null ? null : buildShapeFields(settings, drag.from, endOf(drag));

  return (
    <div
      className={styles.layer}
      data-layer="shapes"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => setHoverPoint(null)}
    >
      {preview !== null && (
        <div className={styles.preview} style={{ left: preview.position.x, top: preview.position.y }}>
          <ShapeGraphic shape={preview} />
        </div>
      )}
      {hoverPoint !== null && drag === null && (
        <span
          className={styles.cursorTip}
          // The tip stays at screen size whatever the zoom, and upright whatever the page's turn.
          style={{ left: hoverPoint.x, top: hoverPoint.y, scale: `${1 / scale}`, transform: uprightTransformOf(turn, "translate(26px, 4px)") }}
        >
          {t(CURSOR_TIP_KEY[settings.shapeKind])}
        </span>
      )}
    </div>
  );
}
