import { useState, type PointerEvent } from "react";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { usePresetColor } from "@/entities/tool-preset/ui/use-preset-color";
import { usePresetColorIndex } from "@/entities/tool-preset/ui/use-preset-color-index";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { PageLayerProps, PagePoint } from "@/shared/config/feature-definition";
import { toRect } from "@/shared/lib/rect";
import { buildHighlightAreaPayload } from "../model/build-highlight-area-payload";
import { commitHighlightArea } from "../model/commit-highlight-area";
import { HIGHLIGHT_AREA_TOOL_ID } from "./highlight-area-tool-id";
import styles from "./HighlightAreaLayer.module.scss";

interface Drag {
  startPoint: PagePoint;
  endPoint: PagePoint;
}

export function HighlightAreaLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(HIGHLIGHT_AREA_TOOL_ID);
  const submitChange = useSubmitChange();
  const pageIndex = usePageIndex(pageId);
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const color = usePresetColor("highlighter");
  const colorIndex = usePresetColorIndex("highlighter");
  const [drag, setDrag] = useState<Drag | null>(null);

  if (!isActive) {
    return null;
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const startPoint = toPagePoint(event);

    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ startPoint, endPoint: startPoint });
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag !== null) {
      setDrag({ ...drag, endPoint: toPagePoint(event) });
    }
  };

  const handlePointerUp = () => {
    const payload = drag === null ? null : buildHighlightAreaPayload(pageId, toRect(drag.startPoint, drag.endPoint), color);

    setDrag(null);

    if (payload !== null) {
      fireAndForget(() => commitHighlightArea({ commitChange: submitChange, notifyHostAboutEvent }, payload, { pageIndex, colorIndex }));
    }
  };

  const previewRect = drag === null ? null : toRect(drag.startPoint, drag.endPoint);

  return (
    <div
      className={styles.layer}
      data-layer="highlight-area"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {previewRect !== null && (
        <div
          className={styles.preview}
          style={{
            left: previewRect.position.x,
            top: previewRect.position.y,
            width: previewRect.width,
            height: previewRect.height,
            backgroundColor: color,
          }}
        />
      )}
    </div>
  );
}
