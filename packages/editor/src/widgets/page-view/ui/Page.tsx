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
import { pagePointOf, turnedSize, turnTransform } from "@/shared/lib/page-turn";
import { orderPageObjectList } from "../lib/order-page-object-list";
import { ObjectBar } from "./ObjectBar";
import { PageObjectView } from "./PageObjectView";
import styles from "./PageView.module.scss";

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
  const pageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const width = page?.width ?? 0;
  const height = page?.height ?? 0;
  const turn = page?.turn ?? 0;

  // Measured on the page's own box, which is not turned: the point on the turned page as shown, then on the page.
  const toPagePoint = useCallback(
    ({ clientX, clientY }: ClientPoint): PagePoint => {
      const bounds = pageRef.current?.getBoundingClientRect();

      if (bounds === undefined) {
        return { x: 0, y: 0 };
      }

      const point = pagePointOf(
        { x: (clientX - bounds.left) / scale, y: (clientY - bounds.top) / scale },
        { width, height },
        turn,
      );

      return { x: Math.round(point.x), y: Math.round(point.y) };
    },
    [scale, width, height, turn],
  );

  usePageCanvas(pageId, canvasRef, scale, contentRevision);

  if (page === undefined) {
    return null;
  }

  // A turned page is shown turned, with everything on it, and edited like any other: the tools read the pointer
  // through `toPagePoint`, which turns it back into the page's own units.
  const scaledSize = { width: page.width * scale, height: page.height * scale };
  const shownSize = turnedSize(scaledSize, page.turn);
  const selectedPageObject = page.objectList.find((pageObject) => pageObject.id === selectedObjectId);
  const selectedBounds = selectedPageObject === undefined ? undefined : page.boundsById[selectedPageObject.id];

  return (
    <div ref={pageRef} className={styles.page} style={shownSize} data-page-id={pageId} data-page-turn={page.turn}>
      <div className={styles.turn} style={{ ...scaledSize, transform: turnTransform(scaledSize, page.turn) }}>
        <canvas ref={canvasRef} className={styles.canvas} />
        <div
          className={styles.sheet}
          style={{ width: page.width, height: page.height, transform: `scale(${scale})` }}
          onMouseDown={clearSelection}
        >
          {orderPageObjectList(page.objectList).map((pageObject) => (
            <PageObjectView
              key={pageObject.id}
              pageId={pageId}
              pageObject={pageObject}
              objectInteractionList={objectInteractionList}
            />
          ))}
          {pageLayerList.map(({ id, PageLayer }) => (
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
          pageSize={page}
          pageTurn={page.turn}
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
