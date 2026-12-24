import { memo, useCallback, useRef } from "react";
import { useTranslations } from "use-intl";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { usePageCanvas } from "@/entities/document/ui/use-page-canvas";
import { useSelectedObjectIdOnPage } from "@/entities/selection/ui/use-selected-object-id-on-page";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useScale } from "@/entities/viewport/ui/use-scale";
import type {
  ClientPoint,
  ObjectBarItemEntry,
  ObjectInteractionEntry,
  PageLayerEntry,
  PagePoint,
} from "@/shared/config/feature-definition";
import { FeatureErrorBoundary } from "@/shared/error-reporting/FeatureErrorBoundary";
import { useRenderCount } from "@/shared/hooks/use-render-count";
import { turnedSize, turnTransform } from "@/shared/lib/page-turn";
import { orderPageObjectList } from "../lib/order-page-object-list";
import { ObjectBar } from "./ObjectBar";
import { PageObjectView } from "./PageObjectView";
import styles from "./PageView.module.scss";

const NO_INTERACTION_LIST: ObjectInteractionEntry[] = [];

interface PageProps {
  pageId: string;
  pageLayerList: PageLayerEntry[];
  objectInteractionList: ObjectInteractionEntry[];
  objectBarItemList: ObjectBarItemEntry[];
}

export const Page = memo(function Page({ pageId, pageLayerList, objectInteractionList, objectBarItemList }: PageProps) {
  const page = useDocumentValue((snapshot) => snapshot.pageById[pageId]);
  const contentRevision = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.contentRevision ?? 0);
  const scale = useScale();
  const { clearSelection } = useSelectionActions();
  const selectedObjectId = useSelectedObjectIdOnPage(pageId);
  const renderCount = useRenderCount();
  const t = useTranslations("pageView");
  const sheetRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const toPagePoint = useCallback(
    ({ clientX, clientY }: ClientPoint): PagePoint => {
      const bounds = sheetRef.current?.getBoundingClientRect();

      if (bounds === undefined) {
        return { x: 0, y: 0 };
      }

      return { x: Math.round((clientX - bounds.left) / scale), y: Math.round((clientY - bounds.top) / scale) };
    },
    [scale],
  );

  usePageCanvas(pageId, canvasRef, scale, contentRevision);

  if (page === undefined) {
    return null;
  }

  // A turned page is shown turned, with everything on it, but not edited: the tools and the object bar read the
  // pointer in the page's own, unturned units. Turned back, it is edited as before.
  const isTurned = page.turn !== 0;
  const scaledSize = { width: page.width * scale, height: page.height * scale };
  const shownSize = turnedSize(scaledSize, page.turn);
  const selectedPageObject = isTurned ? undefined : page.objectList.find((pageObject) => pageObject.id === selectedObjectId);
  const selectedBounds = selectedPageObject === undefined ? undefined : page.boundsById[selectedPageObject.id];

  return (
    <div className={styles.page} style={shownSize} data-page-id={pageId} data-page-turn={page.turn}>
      <div className={styles.turn} style={{ ...scaledSize, transform: turnTransform(scaledSize, page.turn) }}>
        <canvas ref={canvasRef} className={styles.canvas} />
        <div
          // Remounted when the page turns or turns back: its objects then call a different set of interaction hooks.
          key={isTurned ? "turned" : "editable"}
          ref={sheetRef}
          className={styles.sheet}
          style={{ width: page.width, height: page.height, transform: `scale(${scale})` }}
          onMouseDown={clearSelection}
        >
          {orderPageObjectList(page.objectList).map((pageObject) => (
            <PageObjectView
              key={pageObject.id}
              pageId={pageId}
              pageObject={pageObject}
              objectInteractionList={isTurned ? NO_INTERACTION_LIST : objectInteractionList}
            />
          ))}
          {!isTurned &&
            pageLayerList.map(({ id, PageLayer }) => (
              <FeatureErrorBoundary key={id} featureId={id} slot="PageLayer">
                <PageLayer pageId={pageId} toPagePoint={toPagePoint} />
              </FeatureErrorBoundary>
            ))}
        </div>
      </div>
      {selectedPageObject !== undefined && selectedBounds !== undefined && objectBarItemList.length > 0 && (
        <ObjectBar
          pageId={pageId}
          pageObject={selectedPageObject}
          bounds={selectedBounds}
          scale={scale}
          itemList={objectBarItemList}
        />
      )}
      <span className={styles.renderCount} data-render-count={renderCount}>
        {pageId} · {t("renderCount", { count: renderCount })}
      </span>
    </div>
  );
});
