import { useState, type PointerEvent } from "react";
import type { Point } from "@editor/document/model/primitive";
import { useApplyChange } from "@/entities/document/ui/use-apply-change";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useTrack } from "@/shared/analytics/AnalyticsProvider";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { usePendingList } from "@/shared/hooks/use-pending-list";
import { useLocale } from "@/shared/i18n/TextProvider";
import { useText } from "@/shared/i18n/use-text";
import { signDateEvents } from "../config/events";
import { signDateTexts } from "../config/texts";
import { commitDate } from "../model/commit-date";
import { formatDate } from "../model/format-date";
import { SIGN_DATE_TOOL_ID } from "./sign-date-tool-id";
import { useSignDateSettings } from "./use-sign-date-settings";
import { useToday } from "./use-today";
import styles from "./SignDateLayer.module.scss";

/** The text's box starts a little above the pointer, so the date lands on the line the pointer is on. */
function textPositionAt(point: Point, fontSize: number): Point {
  return { x: point.x, y: Math.max(0, Math.round(point.y - fontSize * 0.6)) };
}

interface PlacedDate {
  position: Point;
  text: string;
  fontSize: number;
}

/** While the date tool is active: today follows the pointer, a click puts it on the page as plain text. */
export function SignDateLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(SIGN_DATE_TOOL_ID);
  const settings = useSignDateSettings();
  const applyChange = useApplyChange();
  const pageIndex = usePageIndex(pageId);
  const track = useTrack(signDateEvents);
  const scale = useScale();
  const locale = useLocale();
  const today = useToday();
  const text = useText(signDateTexts);
  const [hoverPoint, setHoverPoint] = useState<Point | null>(null);
  // A placed date stays drawn here until the page canvas repaints with it.
  const [placedList, holdUntilPainted] = usePendingList<PlacedDate>();

  const placedDateList = placedList.map(({ key, item }) => (
    <span key={key} className={styles.date} style={{ left: item.position.x, top: item.position.y, fontSize: item.fontSize }}>
      {item.text}
    </span>
  ));

  if (!isActive) {
    return placedDateList.length === 0 ? null : <>{placedDateList}</>;
  }

  const dateText = formatDate(today, settings.format, locale);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;

    event.preventDefault();

    const placed = { position: textPositionAt(toPagePoint(event), settings.fontSize), text: dateText, fontSize: settings.fontSize };

    holdUntilPainted(
      placed,
      commitDate({ commitChange: applyChange, track }, { pageId, ...placed }, { pageIndex, format: settings.format }),
    );
  };

  const preview = hoverPoint === null ? null : textPositionAt(hoverPoint, settings.fontSize);

  return (
    <div
      className={styles.layer}
      data-layer="sign-date"
      onPointerDown={handlePointerDown}
      onPointerMove={(event) => setHoverPoint(toPagePoint(event))}
      onPointerLeave={() => setHoverPoint(null)}
    >
      {placedDateList}
      {preview !== null && hoverPoint !== null && (
        <>
          <span className={`${styles.date} ${styles.preview}`} style={{ left: preview.x, top: preview.y, fontSize: settings.fontSize }}>
            {dateText}
          </span>
          <span
            className={styles.cursorTip}
            // The tip stays at screen size whatever the zoom.
            style={{ left: hoverPoint.x, top: hoverPoint.y, scale: `${1 / scale}` }}
          >
            {text("signDate.cursorTip")}
          </span>
        </>
      )}
    </div>
  );
}
