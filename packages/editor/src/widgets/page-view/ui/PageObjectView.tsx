import type { MouseEvent } from "react";
import type { PageObject } from "@editor/document/model/primitive";
import { useObjectBounds } from "@/entities/document/ui/use-object-bounds";
import { useIsObjectSelected } from "@/entities/selection/ui/use-is-object-selected";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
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
      onSelect: () => selectObject({ pageId, objectId: pageObject.id }),
      onClick: () => activateObject({ pageId, objectId: pageObject.id }),
    }),
  );

  const onMouseDown = interactionResultList.length === 0
    ? undefined
    : (event: MouseEvent) => {
        for (const result of interactionResultList) result.onMouseDown?.(event);
      };

  const transformList = interactionResultList.flatMap((result) => (result.transform === undefined ? [] : [result.transform]));
  const transform = transformList.length === 0 ? undefined : transformList.join(" ");

  const objectType = pageObjectTypeOf(pageObject);
  const { width, height } = bounds ?? objectType.initialBounds(pageObject);

  return (
    <div
      className={[styles.object, objectType.boxClassName].join(" ")}
      data-object-id={pageObject.id}
      data-object-type={pageObject.type}
      data-selected={isSelected}
      style={{ left: pageObject.position.x, top: pageObject.position.y, width, height, transform }}
      onMouseDown={onMouseDown}
    >
      {objectType.renderOnPage(pageObject)}
    </div>
  );
}
