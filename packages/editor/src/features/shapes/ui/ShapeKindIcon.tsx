import { ArrowUpRightIcon, CircleIcon, LineSegmentIcon, RectangleIcon } from "@phosphor-icons/react";
import type { ShapeKind } from "@editor/document/model/primitive";

const ICON_BY_KIND = {
  rect: RectangleIcon,
  ellipse: CircleIcon,
  line: LineSegmentIcon,
  arrow: ArrowUpRightIcon,
} satisfies Record<ShapeKind, unknown>;

export function ShapeKindIcon({ shapeKind }: { shapeKind: ShapeKind }) {
  const Icon = ICON_BY_KIND[shapeKind];

  return <Icon />;
}
