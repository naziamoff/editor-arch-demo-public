import { Fragment } from "react";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { rotationOf } from "@/entities/page-object/model/page-object-rotation";
import { usePageObjectTypeOf } from "@/entities/page-object/ui/PageObjectTypeRegistryProvider";
import { sharedTexts } from "@/shared/config/texts";
import { useRenderCount } from "@/shared/hooks/use-render-count";
import { useText } from "@/shared/i18n/use-text";
import { thumbnailsTexts } from "../config/texts";
import { THUMBNAIL_WIDTH, toThumbnailScale } from "../lib/thumbnail-scale";
import styles from "./Thumbnails.module.scss";

interface ThumbnailProps {
  pageId: string;
  pageNumber: number;
}

export function Thumbnail({ pageId, pageNumber }: ThumbnailProps) {
  const page = useDocumentValue((snapshot) => snapshot.pageById[pageId]);
  const renderCount = useRenderCount();
  const text = useText(thumbnailsTexts);
  const pageObjectTypeOf = usePageObjectTypeOf();
  const sharedText = useText(sharedTexts);

  if (page === undefined) {
    return null;
  }

  const scale = toThumbnailScale(page.width);

  return (
    <div className={styles.thumbnail} data-thumbnail-page-id={pageId}>
      <div className={styles.preview} style={{ width: THUMBNAIL_WIDTH, height: page.height * scale }}>
        <div
          className={styles.sheet}
          style={{ width: page.width, height: page.height, transform: `scale(${scale})` }}
        >
          {page.objectList.map((pageObject) => {
            const shown = pageObjectTypeOf(pageObject).renderOnThumbnail(pageObject);
            const rotation = rotationOf(pageObject);
            const bounds = page.boundsById[pageObject.id];

            if (rotation === 0 || bounds === undefined) return <Fragment key={pageObject.id}>{shown}</Fragment>;

            // A layer over the whole sheet, turned about the object's centre: the object keeps its own placement in it.
            const originX = pageObject.position.x + bounds.width / 2;
            const originY = pageObject.position.y + bounds.height / 2;

            return (
              <div
                key={pageObject.id}
                className={styles.turnedLayer}
                style={{ transform: `rotate(${rotation}deg)`, transformOrigin: `${originX}px ${originY}px` }}
              >
                {shown}
              </div>
            );
          })}
        </div>
      </div>
      <div className={styles.caption}>
        <span className={styles.pageNumber}>{pageNumber}</span>
        <span data-thumbnail-object-count={page.objectList.length}>
          {text("thumbnails.objectCount")}: {page.objectList.length}
        </span>
      </div>
      <span className={styles.renderCount}>
        {sharedText("common.renderCount")}: {renderCount}
      </span>
    </div>
  );
}
