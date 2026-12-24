import { memo } from "react";
import { useTranslations } from "use-intl";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { ThumbnailObjectLayer } from "@/entities/page-object/ui/ThumbnailObjectLayer";
import { useRenderCount } from "@/shared/hooks/use-render-count";
import { turnedSize, turnTransform } from "@/shared/lib/page-turn";
import { THUMBNAIL_WIDTH, toThumbnailScale } from "../lib/thumbnail-scale";
import styles from "./Thumbnails.module.scss";

interface ThumbnailProps {
  pageId: string;
  pageNumber: number;
  /** The page in view: a ring round the thumbnail and its number on a tint. */
  isCurrent: boolean;
}

/** Memoized: a drag renders the list when it starts and ends, and the render count shows only what a page changed. */
export const Thumbnail = memo(function Thumbnail({ pageId, pageNumber, isCurrent }: ThumbnailProps) {
  const page = useDocumentValue((snapshot) => snapshot.pageById[pageId]);
  const renderCount = useRenderCount();
  const t = useTranslations();

  if (page === undefined) {
    return null;
  }

  // The thumbnail is as wide as the page shows: turned, a page's height runs across.
  const shownSize = turnedSize(page, page.turn);
  const scale = toThumbnailScale(shownSize.width);
  const scaledSize = { width: page.width * scale, height: page.height * scale };

  return (
    <div
      className={styles.thumbnail}
      data-thumbnail-page-id={pageId}
      data-page-card-id={pageId}
      data-current={isCurrent || undefined}
      aria-current={isCurrent ? "page" : undefined}
    >
      <div className={styles.preview} data-page-frame data-page-button style={{ width: THUMBNAIL_WIDTH, height: shownSize.height * scale }}>
        <div className={styles.turn} style={{ ...scaledSize, transform: turnTransform(scaledSize, page.turn) }}>
          <div
            className={styles.sheet}
            style={{ width: page.width, height: page.height, transform: `scale(${scale})` }}
          >
            <ThumbnailObjectLayer
              objectList={page.objectList}
              boundsById={page.boundsById}
              turnedLayerClassName={styles.turnedLayer}
            />
          </div>
        </div>
      </div>
      <span className={styles.pageNumber}>{pageNumber}</span>
      <span className={styles.renderCount}>
        {t("pageView.renderCount", { count: renderCount })}
      </span>
    </div>
  );
});
