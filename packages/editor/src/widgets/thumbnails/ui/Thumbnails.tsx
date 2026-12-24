import { useRef } from "react";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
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

/** The pages one under another, at the left of the page view. A thumbnail can be dragged to move its page. */
export function Thumbnails({ usePageMove }: ThumbnailsProps) {
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);
  // The hook is the host's choice made at mount, so the list calls one or the other for its whole life.
  const useMove: () => MovePages | null = usePageMove ?? useNoPageMove;
  const movePages = useMove();
  const listRef = useRef<HTMLElement>(null);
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
    <aside
      ref={listRef}
      className={styles.list}
      data-movable={movePages !== null}
      onPointerDown={drag.onPointerDown}
      onClickCapture={drag.onClickCapture}
    >
      {pageIdList.map((pageId, pageIndex) => (
        <Thumbnail key={pageId} pageId={pageId} pageNumber={pageIndex + 1} />
      ))}
      <div ref={traceRef} className={styles.trace} aria-hidden />
      <div ref={lineRef} className={styles.line} aria-hidden />
    </aside>
  );
}
