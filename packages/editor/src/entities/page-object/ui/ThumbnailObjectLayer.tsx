import { Fragment } from "react";
import type { ObjectBounds, ObjectId, PageObject } from "@editor/document/model/primitive";
import { rotationOf } from "../model/page-object-rotation";
import { pageObjectTypeOf } from "./page-object-type-registry";

interface ThumbnailObjectLayerProps {
  objectList: readonly PageObject[];
  boundsById: Readonly<Record<ObjectId, ObjectBounds>>;
  /** Classes for the layer a turned object gets: it must cover the whole sheet. */
  turnedLayerClassName: string | undefined;
}

/** The page's objects as a thumbnail draws them, in page units: the caller scales the sheet they sit on. */
export function ThumbnailObjectLayer({ objectList, boundsById, turnedLayerClassName }: ThumbnailObjectLayerProps) {
  return objectList.map((pageObject) => {
    const shown = pageObjectTypeOf(pageObject).renderOnThumbnail(pageObject);
    const rotation = rotationOf(pageObject);
    const bounds = boundsById[pageObject.id];

    if (rotation === 0 || bounds === undefined) return <Fragment key={pageObject.id}>{shown}</Fragment>;

    // A layer over the whole sheet, turned about the object's centre: the object keeps its own placement in it.
    const originX = pageObject.position.x + bounds.width / 2;
    const originY = pageObject.position.y + bounds.height / 2;

    return (
      <div
        key={pageObject.id}
        className={turnedLayerClassName}
        style={{ transform: `rotate(${rotation}deg)`, transformOrigin: `${originX}px ${originY}px` }}
      >
        {shown}
      </div>
    );
  });
}
