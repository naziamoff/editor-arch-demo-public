import type { ObjectBounds, PageObject, PageTurn } from "@editor/document/model/primitive";
import { rotationOf } from "@/entities/page-object/model/page-object-rotation";
import { pageObjectTypeOf } from "@/entities/page-object/ui/page-object-type-registry";
import type { ObjectBarItemEntry } from "@/shared/config/feature-definition";
import { FeatureErrorBoundary } from "@/shared/error-reporting/FeatureErrorBoundary";
import { shownPointOf, type BoxSize } from "@/shared/lib/page-turn";
import styles from "./ObjectBar.module.scss";

/** Gap between the bar and the object it belongs to, in screen pixels. */
const BAR_GAP = 12;
/** With less room than this above the object (the floating toolbar sits there), the bar opens below it. */
const MIN_ROOM_ABOVE = 64;
/**
 * How far a turn handle can reach out of an object's frame, in screen pixels: the bar keeps that much further from
 * an object that can be turned, whichever way the handle points.
 */
const TURN_HANDLE_REACH = 36;

/**
 * Where the object shows on the page as the page is shown, in page units: turned by its own turn and the page's. The
 * bar sits clear of its top or bottom on the screen.
 */
function shownBox(pageObject: PageObject, bounds: ObjectBounds, pageSize: BoxSize, pageTurn: PageTurn) {
  const radians = ((rotationOf(pageObject) + pageTurn) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const height = bounds.width * sin + bounds.height * cos;
  const center = shownPointOf(
    { x: pageObject.position.x + bounds.width / 2, y: pageObject.position.y + bounds.height / 2 },
    pageSize,
    pageTurn,
  );

  return { centerX: center.x, top: center.y - height / 2, height };
}

interface ObjectBarProps {
  pageId: string;
  pageObject: PageObject;
  bounds: ObjectBounds;
  /** The page's own box and how it is turned as shown: the bar stands over the object as the screen shows it. */
  pageSize: BoxSize;
  pageTurn: PageTurn;
  scale: number;
  itemList: ObjectBarItemEntry[];
}

/** The selected object's own controls, floating over it at screen size whatever the zoom. */
export function ObjectBar({ pageId, pageObject, bounds, pageSize, pageTurn, scale, itemList }: ObjectBarProps) {
  const box = shownBox(pageObject, bounds, pageSize, pageTurn);
  const gap = BAR_GAP + (pageObjectTypeOf(pageObject).rotatable ? TURN_HANDLE_REACH : 0);
  const left = box.centerX * scale;
  const top = box.top * scale;
  const isBelow = top < MIN_ROOM_ABOVE;

  return (
    <div
      className={styles.bar}
      role="toolbar"
      data-object-bar={pageObject.id}
      data-placement={isBelow ? "below" : "above"}
      style={{
        left,
        top: isBelow ? top + box.height * scale + gap : top - gap,
      }}
      // Pressing a control must not reach the page, which would drop the selection.
      onMouseDown={(event) => event.stopPropagation()}
    >
      {itemList.map(({ id, ObjectBarItem }) => (
        <FeatureErrorBoundary key={id} featureId={id} slot="ObjectBarItem">
          <ObjectBarItem pageId={pageId} pageObject={pageObject} />
        </FeatureErrorBoundary>
      ))}
    </div>
  );
}
