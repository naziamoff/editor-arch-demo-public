import { useRef } from "react";
import { useTranslations } from "use-intl";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useCurrentPageId } from "@/entities/viewport/ui/use-current-page-id";
import type { MovePages, UsePageMove } from "@/shared/config/feature-definition";
import { usePageDrag } from "@/shared/hooks/use-page-drag";
import { Thumbnail } from "./Thumbnail";
import styles from "./Thumbnails.module.scss";

interface ThumbnailsProps {
  /** Lets a thumbnail be dragged to a new place among the pages; null keeps them where they are. */
  usePageMove: UsePageMove | null;
}

function useNoPageMove(): MovePages | null {
  return null;
}

/**
 * The pages one under another, in a column of their own at the left of the page view; the page in view wears a ring.
 * A thumbnail can be dragged to move its page.
 */
export function Thumbnails({ usePageMove }: ThumbnailsProps) {
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);
  const currentPageId = useCurrentPageId();
  const t = useTranslations("pages");
  // The hook is the host's choice made at mount, so the list calls one or the other for its whole life.
  const useMove: () => MovePages | null = usePageMove ?? useNoPageMove;
  const movePages = useMove();
  const listRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const traceRef = useRef<HTMLDivElement>(null);
  const drag = usePageDrag({
    scrollerRef: listRef,
    listRef,
    lineRef,
    traceRef,
    flow: "column",
    order: pageIdList,
    movePages,
  });

  return (
    <aside className={styles.panel} aria-labelledby="thumbnails-title">
      <h2 id="thumbnails-title" className={styles.title}>
        {t("label")}
      </h2>
      <div
        ref={listRef}
        className={styles.list}
        data-movable={movePages !== null}
        onPointerDown={drag.onPointerDown}
        onClickCapture={drag.onClickCapture}
      >
        {pageIdList.map((pageId, pageIndex) => (
          <Thumbnail
            key={pageId}
            pageId={pageId}
            pageNumber={pageIndex + 1}
            // A flag, not the id: when the page in view changes, only the two thumbnails it moves between render.
            isCurrent={pageId === currentPageId}
          />
        ))}
        <div ref={traceRef} className={styles.trace} aria-hidden />
        <div ref={lineRef} className={styles.line} aria-hidden />
      </div>
    </aside>
  );
}
