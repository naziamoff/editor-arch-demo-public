import { useState, type PointerEvent } from "react";
import type { Point, SignatureDrawing } from "@editor/document/model/primitive";
import type { ClientPoint, PagePoint } from "@/shared/config/feature-definition";
import { uprightTransformOf } from "@/shared/lib/page-turn";
import { SignatureGraphic } from "@/shared/ui/SignatureGraphic";
import { placeAt, type PlacedBox, type PlacementPage } from "../model/place-signature";
import styles from "./SignaturePlacementLayer.module.scss";

interface SignaturePlacementLayerProps {
  toPagePoint(clientPoint: ClientPoint): PagePoint;
  /** The page's size, in page units, and its turn: the signature stays inside it, upright as the page is shown. */
  page: PlacementPage;
  /** The view's zoom: the cursor tip stays at screen size. */
  scale: number;
  drawing: SignatureDrawing;
  /** On the page, in page units. */
  height: number;
  cursorTip: string;
  onPlace: (box: PlacedBox) => void;
}

/** The saved signature rides under the pointer at the size it will have; a click puts it there. */
export function SignaturePlacementLayer({ toPagePoint, page, scale, drawing, height, cursorTip, onPlace }: SignaturePlacementLayerProps) {
  const [hoverPoint, setHoverPoint] = useState<Point | null>(null);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;

    event.preventDefault();
    onPlace(placeAt(drawing, toPagePoint(event), height, page));
  };

  const preview = hoverPoint === null ? null : placeAt(drawing, hoverPoint, height, page);

  return (
    <div
      className={styles.layer}
      data-layer="signature-placement"
      onPointerDown={handlePointerDown}
      onPointerMove={(event) => setHoverPoint(toPagePoint(event))}
      onPointerLeave={() => setHoverPoint(null)}
    >
      {preview !== null && hoverPoint !== null && (
        <>
          <div
            className={styles.preview}
            style={{
              left: preview.position.x,
              top: preview.position.y,
              transform: preview.rotation === undefined ? undefined : `rotate(${preview.rotation}deg)`,
            }}
          >
            <SignatureGraphic drawing={drawing} width={preview.width} height={preview.height} />
          </div>
          <span
            className={styles.cursorTip}
            // The tip stays at screen size whatever the zoom, and upright whatever the page's turn.
            style={{ left: hoverPoint.x, top: hoverPoint.y, scale: `${1 / scale}`, transform: uprightTransformOf(page.turn ?? 0, "translate(26px, 4px)") }}
          >
            {cursorTip}
          </span>
        </>
      )}
    </div>
  );
}
