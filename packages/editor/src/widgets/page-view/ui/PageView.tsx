import { useEffect, useLayoutEffect, useRef } from "react";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useReadCurrentPageId } from "@/entities/viewport/ui/use-read-current-page-id";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useViewportActions } from "@/entities/viewport/ui/use-viewport-actions";
import type { ObjectBarItemEntry, ObjectInteractionEntry, PageLayerEntry } from "@/shared/config/feature-definition";
import { pickCurrentPage } from "../lib/pick-current-page";
import { Page } from "./Page";
import styles from "./PageView.module.scss";

interface PageViewProps {
  pageLayerList: PageLayerEntry[];
  objectInteractionList: ObjectInteractionEntry[];
  objectBarItemList: ObjectBarItemEntry[];
}

const VISIBLE_SHARE_STEP_LIST = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

export function PageView({ pageLayerList, objectInteractionList, objectBarItemList }: PageViewProps) {
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);
  const scale = useScale();
  const { setCurrentPageId } = useViewportActions();
  const readCurrentPageId = useReadCurrentPageId();
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Opens on the page the viewport names, e.g. the one picked in the page grid, before the observer below picks one.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const currentPageId = readCurrentPageId();
    const pageElement = currentPageId === null ? null : scroller?.querySelector(`[data-page-id="${CSS.escape(currentPageId)}"]`);

    if (scroller === null || !(pageElement instanceof HTMLElement)) return;

    // The page's top goes where the first page's top stands: under the toolbar, past the scroller's top padding.
    const topPadding = Number.parseFloat(getComputedStyle(scroller).paddingTop) || 0;

    scroller.scrollTop += pageElement.getBoundingClientRect().top - scroller.getBoundingClientRect().top - topPadding;
  }, [readCurrentPageId]);

  // Tells the viewport which page is in view, for "page 2 / 3" and the like.
  useEffect(() => {
    const scroller = scrollerRef.current;

    if (scroller === null || typeof IntersectionObserver === "undefined") {
      return;
    }

    const visibleRatioById = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entryList) => {
        for (const entry of entryList) {
          const pageId = entry.target instanceof HTMLElement ? entry.target.dataset.pageId : undefined;

          if (pageId !== undefined) visibleRatioById.set(pageId, entry.intersectionRatio);
        }

        const currentPageId = pickCurrentPage(pageIdList, visibleRatioById);

        if (currentPageId !== null) setCurrentPageId(currentPageId);
      },
      { root: scroller, threshold: VISIBLE_SHARE_STEP_LIST },
    );

    for (const pageElement of scroller.querySelectorAll("[data-page-id]")) observer.observe(pageElement);

    return () => observer.disconnect();
  }, [pageIdList, scale, setCurrentPageId]);

  return (
    <div ref={scrollerRef} className={styles.scroller} data-page-scroller>
      {pageIdList.map((pageId) => (
        <Page
          key={pageId}
          pageId={pageId}
          pageLayerList={pageLayerList}
          objectInteractionList={objectInteractionList}
          objectBarItemList={objectBarItemList}
        />
      ))}
    </div>
  );
}
