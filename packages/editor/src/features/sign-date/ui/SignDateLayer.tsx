import { useState, type PointerEvent } from "react";
import { useLocale, useTranslations } from "use-intl";
import type { Point } from "@editor/document/model/primitive";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { usePageTurn } from "@/entities/document/ui/use-page-turn";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { usePendingList } from "@/shared/hooks/use-pending-list";
import { pointAlongTurn, uprightRotationOf, uprightTransformOf, type BoxSize } from "@/shared/lib/page-turn";
import { commitDate } from "../model/commit-date";
import { formatDate } from "../model/format-date";
import { SIGN_DATE_TOOL_ID } from "./sign-date-tool-id";
import { useSignDateSettings } from "./use-sign-date-settings";
import { useToday } from "./use-today";
import styles from "./SignDateLayer.module.scss";

/**
 * The text's box starts a little above the pointer as the date reads, so it lands on the line the pointer is on. Turned
 * dates go up their own way: on a page turned 90°, towards the page's left.
 */
function textPositionAt(point: Point, fontSize: number, rotation: number, pageSize: BoxSize): Point {
  const start = pointAlongTurn(point, { x: 0, y: -fontSize * 0.6 }, rotation);

  return {
    x: Math.min(pageSize.width, Math.max(0, Math.round(start.x))),
    y: Math.min(pageSize.height, Math.max(0, Math.round(start.y))),
  };
}

/** A date turned about its start as the writer draws it. */
function dateStyleOf(position: Point, fontSize: number, rotation: number) {
  return {
    left: position.x,
    top: position.y,
    fontSize,
    ...(rotation === 0 ? {} : { transform: `rotate(${rotation}deg)`, transformOrigin: "0 0" }),
  };
}

interface PlacedDate {
  position: Point;
  text: string;
  fontSize: number;
  rotation: number;
}

/** While the date tool is active: today follows the pointer, a click puts it on the page as plain text. */
export function SignDateLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(SIGN_DATE_TOOL_ID);
  const settings = useSignDateSettings();
  const submitChange = useSubmitChange();
  const pageIndex = usePageIndex(pageId);
  const turn = usePageTurn(pageId);
  const rotation = uprightRotationOf(turn);
  const pageWidth = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.width ?? 0);
  const pageHeight = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.height ?? 0);
  const pageSize = { width: pageWidth, height: pageHeight };
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const scale = useScale();
  const locale = useLocale();
  const today = useToday();
  const t = useTranslations("signDate");
  const [hoverPoint, setHoverPoint] = useState<Point | null>(null);
  // A placed date stays drawn here until the page canvas repaints with it.
  const [placedList, holdUntilPainted] = usePendingList<PlacedDate>();

  const placedDateList = placedList.map(({ key, item }) => (
    <span key={key} className={styles.date} style={dateStyleOf(item.position, item.fontSize, item.rotation)}>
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

    const placed = {
      position: textPositionAt(toPagePoint(event), settings.fontSize, rotation, pageSize),
      text: dateText,
      fontSize: settings.fontSize,
      rotation,
    };

    holdUntilPainted(
      placed,
      commitDate({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, ...placed }, { pageIndex, format: settings.format }),
    );
  };

  const preview = hoverPoint === null ? null : textPositionAt(hoverPoint, settings.fontSize, rotation, pageSize);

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
          <span className={`${styles.date} ${styles.preview}`} style={dateStyleOf(preview, settings.fontSize, rotation)}>
            {dateText}
          </span>
          <span
            className={styles.cursorTip}
            // The tip stays at screen size whatever the zoom, and upright whatever the page's turn.
            style={{ left: hoverPoint.x, top: hoverPoint.y, scale: `${1 / scale}`, transform: uprightTransformOf(turn, "translate(26px, 4px)") }}
          >
            {t("cursorTip")}
          </span>
        </>
      )}
    </div>
  );
}
