import type { ObjectBounds, PageObject } from "@editor/document/model/primitive";
import type { ObjectBarItemEntry } from "@/shared/config/feature-definition";
import styles from "./ObjectBar.module.scss";

/** Gap between the bar and the object it belongs to, in screen pixels. */
const BAR_GAP = 12;
/** With less room than this above the object (the floating toolbar sits there), the bar opens below it. */
const MIN_ROOM_ABOVE = 64;

interface ObjectBarProps {
  pageId: string;
  pageObject: PageObject;
  bounds: ObjectBounds;
  scale: number;
  itemList: ObjectBarItemEntry[];
}

/** The selected object's own controls, floating over it at screen size whatever the zoom. */
export function ObjectBar({ pageId, pageObject, bounds, scale, itemList }: ObjectBarProps) {
  const left = (pageObject.position.x + bounds.width / 2) * scale;
  const top = pageObject.position.y * scale;
  const isBelow = top < MIN_ROOM_ABOVE;

  return (
    <div
      className={styles.bar}
      role="toolbar"
      data-object-bar={pageObject.id}
      data-placement={isBelow ? "below" : "above"}
      style={{
        left,
        top: isBelow ? top + bounds.height * scale + BAR_GAP : top - BAR_GAP,
      }}
      // Pressing a control must not reach the page, which would drop the selection.
      onMouseDown={(event) => event.stopPropagation()}
    >
      {itemList.map(({ id, ObjectBarItem }) => (
        <ObjectBarItem key={id} pageId={pageId} pageObject={pageObject} />
      ))}
    </div>
  );
}
