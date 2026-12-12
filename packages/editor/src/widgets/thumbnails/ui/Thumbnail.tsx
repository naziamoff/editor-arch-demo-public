import { Fragment } from "react";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { pageObjectTypeOf } from "@/entities/page-object/ui/page-object-type-registry";
import { useRenderCount } from "@/shared/hooks/use-render-count";
import { useText } from "@/shared/i18n/use-text";
import { THUMBNAIL_WIDTH, toThumbnailScale } from "../lib/thumbnail-scale";
import styles from "./Thumbnails.module.scss";

interface ThumbnailProps {
  pageId: string;
  pageNumber: number;
}

export function Thumbnail({ pageId, pageNumber }: ThumbnailProps) {
  const page = useDocumentValue((snapshot) => snapshot.pageById[pageId]);
  const renderCount = useRenderCount();
  const text = useText();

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
          {page.objectList.map((pageObject) => (
            <Fragment key={pageObject.id}>{pageObjectTypeOf(pageObject).renderOnThumbnail(pageObject)}</Fragment>
          ))}
        </div>
      </div>
      <div className={styles.caption}>
        <span className={styles.pageNumber}>{pageNumber}</span>
        <span data-thumbnail-object-count={page.objectList.length}>
          {text("thumbnails.objectCount")}: {page.objectList.length}
        </span>
      </div>
      <span className={styles.renderCount}>
        {text("pageView.renderCount")}: {renderCount}
      </span>
    </div>
  );
}
