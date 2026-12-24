import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useTranslations } from "use-intl";
import type { PageId } from "@editor/document/model/primitive";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useReadCurrentPageId } from "@/entities/viewport/ui/use-read-current-page-id";
import { useViewportActions } from "@/entities/viewport/ui/use-viewport-actions";
import type { PageActionEntry } from "@/shared/config/feature-definition";
import { isTextEntryTag } from "@/shared/lib/is-text-entry-tag";
import { nextFocusIndex } from "../lib/grid-focus";
import {
  EMPTY_PAGE_SELECTION,
  pickPage,
  selectAllPages,
  selectedPagesOf,
  selectOnly,
  type PageSelection,
  type PickMode,
} from "../lib/page-selection";
import { PageCard } from "./PageCard";
import { PagesBar } from "./PagesBar";
import styles from "./PageGrid.module.scss";

interface PageGridProps {
  /** What can be done to the selected pages, in the bar's order. */
  pageActionList: readonly PageActionEntry[];
  /** Called on a double click, after the page became the current one: the surface goes back to editing. */
  onOpenPage(): void;
}

/** How many cards stand in the first row: what ↑ and ↓ step over. */
function columnCountOf(grid: HTMLElement | null): number {
  const cardList = grid === null ? [] : Array.from(grid.querySelectorAll<HTMLElement>("[data-page-card-id]"));
  const firstTop = cardList[0]?.offsetTop;

  return Math.max(1, cardList.filter((card) => card.offsetTop === firstTop).length);
}

/**
 * Every page of the document as a card, for work on whole pages. The page that was current is selected on entry;
 * the selection is the grid's own, and on leaving the first selected page becomes the current one, so editing goes
 * on from there.
 */
export function PageGrid({ pageActionList, onOpenPage }: PageGridProps) {
  const order = useDocumentValue((snapshot) => snapshot.pageIdList);
  const readCurrentPageId = useReadCurrentPageId();
  const { setCurrentPageId } = useViewportActions();
  const t = useTranslations("pageGrid");
  const gridRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<PageSelection>(() => {
    const currentPageId = readCurrentPageId();

    return currentPageId === null ? EMPTY_PAGE_SELECTION : selectOnly(currentPageId);
  });
  const selectedPageIdList = useMemo(() => selectedPagesOf(selection, order), [selection, order]);
  const orderRef = useRef(order);
  const leavingPageIdRef = useRef<PageId | null>(null);

  orderRef.current = order;
  leavingPageIdRef.current = selectedPageIdList[0] ?? null;

  // A layout effect, so its cleanup runs before the page view that replaces the grid reads the current page.
  useLayoutEffect(
    () => () => {
      if (leavingPageIdRef.current !== null) setCurrentPageId(leavingPageIdRef.current);
    },
    [setCurrentPageId],
  );

  const pick = useCallback((pageId: PageId, mode: PickMode) => {
    setSelection((current) => pickPage(current, pageId, orderRef.current, mode));
  }, []);

  const open = useCallback(
    (pageId: PageId) => {
      setSelection(selectOnly(pageId));
      leavingPageIdRef.current = pageId;
      onOpenPage();
    },
    [onOpenPage],
  );

  const handleCardKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, pageId: PageId) => {
      if (event.key === " ") {
        event.preventDefault();
        pick(pageId, "toggle");

        return;
      }

      const index = orderRef.current.indexOf(pageId);
      const next = nextFocusIndex(index, event.key, columnCountOf(gridRef.current), orderRef.current.length);
      const nextPageId = next === null ? undefined : orderRef.current[next];

      if (nextPageId === undefined) return;

      event.preventDefault();
      gridRef.current?.querySelector<HTMLElement>(`[data-page-card-id="${CSS.escape(nextPageId)}"] button[aria-pressed]`)?.focus();
    },
    [pick],
  );

  // ⌘A and Esc act on the grid wherever the focus is, but not inside a field.
  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      const targetTagName = event.target instanceof HTMLElement ? event.target.tagName : null;

      if (isTextEntryTag(targetTagName)) return;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a") {
        event.preventDefault();
        setSelection(selectAllPages(orderRef.current));
      } else if (event.key === "Escape") {
        setSelection(EMPTY_PAGE_SELECTION);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const clearOnEmptyPlace = (event: MouseEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) setSelection(EMPTY_PAGE_SELECTION);
  };

  return (
    <>
      <div className={styles.scroller} data-page-grid onClick={clearOnEmptyPlace}>
        <div ref={gridRef} className={styles.grid} role="group" aria-label={t("label")} onClick={clearOnEmptyPlace}>
          {order.map((pageId, pageIndex) => (
            <PageCard
              key={pageId}
              pageId={pageId}
              pageNumber={pageIndex + 1}
              isSelected={selectedPageIdList.includes(pageId)}
              hasActions={selectedPageIdList.length <= 1}
              pageActionList={pageActionList}
              onPick={pick}
              onOpen={open}
              onKeyDown={handleCardKeyDown}
            />
          ))}
        </div>
      </div>
      <PagesBar
        selectedPageIdList={selectedPageIdList}
        isAllSelected={selectedPageIdList.length === order.length}
        pageActionList={pageActionList}
        onSelectAll={() => setSelection(selectAllPages(order))}
        onClearSelection={() => setSelection(EMPTY_PAGE_SELECTION)}
      />
    </>
  );
}
