import { useState, type PointerEvent } from "react";
import { useTranslations } from "use-intl";
import type { Point } from "@editor/document/model/primitive";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useScale } from "@/entities/viewport/ui/use-scale";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { FORM_FIELD_KIND_LIST } from "../config/form-field-kind";
import { ADD_FIELDS_TOOL_ID } from "./add-fields-tool-id";
import { useAddFieldsStore, useArmedKind } from "./use-add-fields-store";
import { usePlaceFormField } from "./use-place-form-field";
import styles from "./AddFieldsLayer.module.scss";

/** Space between the box and the tip under it, and between the tip and the page's edge, in screen pixels. */
const TIP_GAP_PX = 6;

/**
 * While a card of Add fields waits for the page: the field's box follows the pointer with a tip under it, and a
 * click puts the field there. Otherwise the layer is not there, so the fields on the page can be picked and moved.
 */
export function AddFieldsLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(ADD_FIELDS_TOOL_ID);
  const armedKind = useArmedKind();
  const addFieldsStore = useAddFieldsStore();
  const placeFormField = usePlaceFormField();
  const readSnapshot = useReadDocumentSnapshot();
  const scale = useScale();
  const t = useTranslations("addFields");
  const [hoverPoint, setHoverPoint] = useState<Point | null>(null);
  // The tip's width on screen, known once it has been drawn, so it can be kept inside the page.
  const [tipWidthPx, setTipWidthPx] = useState(0);
  const entry = FORM_FIELD_KIND_LIST.find((candidate) => candidate.kind === armedKind);

  if (!isActive || entry === undefined) {
    return null;
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();
    addFieldsStore.getState().disarm();
    placeFormField(entry.kind, pageId, toPagePoint(event), "click");
  };

  const tipLeft = (point: Point) => {
    const pageWidth = readSnapshot().pageById[pageId]?.width ?? 0;
    const tipWidth = tipWidthPx / scale;
    const gap = TIP_GAP_PX / scale;

    return Math.max(gap, Math.min(pageWidth - tipWidth - gap, point.x - tipWidth / 2));
  };

  return (
    <div
      className={styles.layer}
      data-layer="add-fields"
      onPointerDown={handlePointerDown}
      onMouseDown={(event) => event.stopPropagation()}
      onPointerMove={(event) => setHoverPoint(toPagePoint(event))}
      onPointerLeave={() => setHoverPoint(null)}
    >
      {hoverPoint !== null && (
        <>
          <span
            className={styles.preview}
            style={{
              left: hoverPoint.x - entry.width / 2,
              top: hoverPoint.y - entry.height / 2,
              width: entry.width,
              height: entry.height,
            }}
          />
          <span
            ref={(element) => {
              if (element !== null && element.offsetWidth !== tipWidthPx) setTipWidthPx(element.offsetWidth);
            }}
            className={styles.cursorTip}
            // The tip stays at screen size whatever the zoom.
            style={{
              left: tipLeft(hoverPoint),
              top: hoverPoint.y + entry.height / 2 + TIP_GAP_PX / scale,
              scale: `${1 / scale}`,
            }}
          >
            {t(entry.cursorTipKey)}
          </span>
        </>
      )}
    </div>
  );
}
