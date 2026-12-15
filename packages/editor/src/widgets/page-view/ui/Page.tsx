import { memo, useCallback, useRef } from "react";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { usePageCanvas } from "@/entities/document/ui/use-page-canvas";
import { useSelectedObjectIdOnPage } from "@/entities/selection/ui/use-selected-object-id-on-page";
import { usePageObjectTypeOf } from "@/entities/page-object/ui/PageObjectTypeRegistryProvider";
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
import { useText } from "@/shared/i18n/use-text";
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
  const pageObjectTypeOf = usePageObjectTypeOf();
  const selectedObjectId = useSelectedObjectIdOnPage(pageId);
  const renderCount = useRenderCount();
  const text = useText();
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

  const selectedPageObject = page.objectList.find((pageObject) => pageObject.id === selectedObjectId);
  const selectedBounds = selectedPageObject === undefined ? undefined : page.boundsById[selectedPageObject.id];

  return (
    <div
      className={styles.page}
      style={{ width: page.width * scale, height: page.height * scale }}
      data-page-id={pageId}
    >
      <canvas ref={canvasRef} className={styles.canvas} />
      <div
        ref={sheetRef}
        className={styles.sheet}
        style={{ width: page.width, height: page.height, transform: `scale(${scale})` }}
        onMouseDown={clearSelection}
      >
        {orderPageObjectList(page.objectList, (pageObject) => pageObjectTypeOf(pageObject).layer).map((pageObject) => (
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
        {pageId} · {text("pageView.renderCount")}: {renderCount}
      </span>
    </div>
  );
});
