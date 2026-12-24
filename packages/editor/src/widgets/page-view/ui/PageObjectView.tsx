import { Fragment, type MouseEvent } from "react";
import type { PageObject } from "@editor/document/model/primitive";
import { useObjectBounds } from "@/entities/document/ui/use-object-bounds";
import { useIsObjectSelected } from "@/entities/selection/ui/use-is-object-selected";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { rotationOf, turnPivotOf } from "@/entities/page-object/model/page-object-rotation";
import { pageObjectTypeOf } from "@/entities/page-object/ui/page-object-type-registry";
import type { ObjectInteractionEntry } from "@/shared/config/feature-definition";
import styles from "./PageView.module.scss";

interface PageObjectViewProps {
  pageId: string;
  pageObject: PageObject;
  objectInteractionList: ObjectInteractionEntry[];
}

export function PageObjectView({ pageId, pageObject, objectInteractionList }: PageObjectViewProps) {
  const isSelected = useIsObjectSelected(pageObject.id);
  const bounds = useObjectBounds(pageId, pageObject.id);
  const { selectObject, activateObject } = useSelectionActions();

  const interactionResultList = objectInteractionList.map((entry) =>
    entry.useObjectInteraction({
      pageId,
      objectId: pageObject.id,
      position: pageObject.position,
      pageObject,
      isSelected,
      onSelect: () => selectObject({ pageId, objectId: pageObject.id }),
      onClick: () => activateObject({ pageId, objectId: pageObject.id }),
    }),
  );

  const onMouseDown = interactionResultList.length === 0
    ? undefined
    : (event: MouseEvent) => {
        for (const result of interactionResultList) result.onMouseDown?.(event);
      };

  const preview = interactionResultList.find((result) => result.preview !== undefined)?.preview;
  const overlayList = interactionResultList.flatMap((result, index) =>
    result.overlay === undefined || result.overlay === null ? [] : [<Fragment key={index}>{result.overlay}</Fragment>],
  );

  const objectType = pageObjectTypeOf(pageObject);
  const shownObject = preview?.pageObject ?? pageObject;
  const { width, height } = preview?.frame ?? bounds ?? objectType.initialBounds(pageObject);
  const { x: left, y: top } = preview?.frame.position ?? pageObject.position;
  // A turned object turns its box about its pivot, after any shift an interaction shows; the overlay turns with it.
  const rotation = rotationOf(shownObject);
  const pivot = turnPivotOf(shownObject, { width, height });
  const transformOrigin = rotation === 0 ? undefined : `${pivot.x - left}px ${pivot.y - top}px`;
  const transformList = [
    ...interactionResultList.flatMap((result) => (result.transform === undefined ? [] : [result.transform])),
    ...(rotation === 0 ? [] : [`rotate(${rotation}deg)`]),
  ];
  const transform = transformList.length === 0 ? undefined : transformList.join(" ");

  return (
    <>
      <div
        className={[styles.object, objectType.boxClassName].join(" ")}
        data-object-id={pageObject.id}
        data-object-type={pageObject.type}
        data-selected={isSelected}
        style={{ left, top, width, height, transform, transformOrigin }}
        onMouseDown={onMouseDown}
      >
        {objectType.renderOnPage(shownObject)}
      </div>
      {overlayList.length > 0 && (
        <div className={styles.objectOverlay} style={{ left, top, width, height, transform, transformOrigin }}>
          {overlayList}
        </div>
      )}
    </>
  );
}
