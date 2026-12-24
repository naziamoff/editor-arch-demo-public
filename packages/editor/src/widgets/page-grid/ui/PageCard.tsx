import { memo, useMemo, useRef, type KeyboardEvent, type MouseEvent } from "react";
import { useTranslations } from "use-intl";
import { Checkbox } from "@editor/ui-kit/Checkbox";
import type { PageId } from "@editor/document/model/primitive";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { usePageCanvas } from "@/entities/document/ui/use-page-canvas";
import { ThumbnailObjectLayer } from "@/entities/page-object/ui/ThumbnailObjectLayer";
import type { PageActionEntry } from "@/shared/config/feature-definition";
import { FeatureErrorBoundary } from "@/shared/error-reporting/FeatureErrorBoundary";
import { turnedSize, turnTransform } from "@/shared/lib/page-turn";
import type { PickMode } from "../lib/page-selection";
import styles from "./PageGrid.module.scss";

/** The box a card fits its page into, turned or not. */
export const CARD_WIDTH = 184;
export const CARD_HEIGHT = 240;

interface PageCardProps {
  pageId: PageId;
  pageNumber: number;
  isSelected: boolean;
  /** Whether it can be dragged, or moved with ⌥ and an arrow. */
  isMovable: boolean;
  /** Carried along with the page in hand: it stays as a trace until the drop. */
  isCarried: boolean;
  /** On the page in hand, how many pages it carries; null when it is alone or not in hand. */
  carryCount: number | null;
  /** Whether the card shows its own actions on hover: not while several pages are selected. */
  hasActions: boolean;
  pageActionList: readonly PageActionEntry[];
  onPick(pageId: PageId, mode: PickMode): void;
  onOpen(pageId: PageId): void;
  onKeyDown(event: KeyboardEvent<HTMLButtonElement>, pageId: PageId): void;
}

function pickModeOf(event: MouseEvent): PickMode {
  if (event.shiftKey) return "range";

  return event.metaKey || event.ctrlKey ? "toggle" : "only";
}

/**
 * One page of the grid: the page as the file draws it, turned as the document turns it, with the marks on top. The
 * page picks it, the checkbox adds it, a double click opens it.
 */
export const PageCard = memo(function PageCard({
  pageId,
  pageNumber,
  isSelected,
  isMovable,
  isCarried,
  carryCount,
  hasActions,
  pageActionList,
  onPick,
  onOpen,
  onKeyDown,
}: PageCardProps) {
  const page = useDocumentValue((snapshot) => snapshot.pageById[pageId]);
  const contentRevision = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.contentRevision ?? 0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const t = useTranslations("pageGrid");
  const thisPageList = useMemo(() => [pageId], [pageId]);
  const shownSize = page === undefined ? { width: 1, height: 1 } : turnedSize(page, page.turn);
  const scale = Math.min(CARD_WIDTH / shownSize.width, CARD_HEIGHT / shownSize.height);

  usePageCanvas(pageId, canvasRef, scale, contentRevision);

  if (page === undefined) {
    return null;
  }

  const scaledSize = { width: page.width * scale, height: page.height * scale };
  // The file's own text is on the canvas already; only the marks are drawn over it.
  const markList = page.objectList.filter((pageObject) => pageObject.type !== "text");

  return (
    <div className={styles.item} data-page-card-id={pageId} data-carried={isCarried}>
      <div className={styles.cell} style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}>
        <div className={styles.frame} data-page-frame data-selected={isSelected} style={turnedSize(scaledSize, page.turn)}>
          <button
            type="button"
            className={styles.thumb}
            data-page-button
            aria-label={t("page", { number: pageNumber })}
            aria-pressed={isSelected}
            aria-description={isMovable ? `${t("pageDescription")} ${t("moveDescription")}` : t("pageDescription")}
            onClick={(event) => onPick(pageId, pickModeOf(event))}
            onDoubleClick={() => onOpen(pageId)}
            onKeyDown={(event) => onKeyDown(event, pageId)}
          >
            <span className={styles.turn} style={{ ...scaledSize, transform: turnTransform(scaledSize, page.turn) }}>
              <canvas ref={canvasRef} className={styles.canvas} />
              <span className={styles.sheet} style={{ width: page.width, height: page.height, transform: `scale(${scale})` }}>
                <ThumbnailObjectLayer objectList={markList} boundsById={page.boundsById} turnedLayerClassName={styles.turnedLayer} />
              </span>
            </span>
          </button>
          <Checkbox
            className={styles.check}
            ariaLabel={t("select", { number: pageNumber })}
            isChecked={isSelected}
            onToggle={(event) => {
              event.stopPropagation();
              onPick(pageId, "toggle");
            }}
          />
          {carryCount !== null && (
            <span className={styles.carryCount} aria-hidden>
              {carryCount}
            </span>
          )}
          {hasActions && pageActionList.length > 0 && (
            <div className={styles.actions} role="toolbar" aria-label={t("actions", { number: pageNumber })}>
              {pageActionList.map(({ id, PageAction }) => (
                <FeatureErrorBoundary key={id} featureId={id} slot="PageAction">
                  <PageAction pageIdList={thisPageList} placement="card" />
                </FeatureErrorBoundary>
              ))}
            </div>
          )}
        </div>
      </div>
      <span className={styles.number} data-selected={isSelected}>
        {pageNumber}
      </span>
    </div>
  );
});
