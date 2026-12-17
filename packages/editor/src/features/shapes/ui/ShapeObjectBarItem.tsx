import type { ShapeKind, ShapePatch } from "@editor/document/model/primitive";
import { isClosedShape } from "@editor/geometry/shape-path";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { ObjectBarItemProps } from "@/shared/config/feature-definition";
import { restyleShape } from "../model/commit-shape";
import { ShapeKindSwitch, ShapeStyleControls } from "./ShapeStyleControls";

const CLOSED_KIND_LIST: ShapeKind[] = ["rect", "ellipse"];
const OPEN_KIND_LIST: ShapeKind[] = ["line", "arrow"];

/** The selected shape's look: each change is one undo step. The kind switches within its family only. */
export function ShapeObjectBarItem({ pageId, pageObject }: ObjectBarItemProps) {
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();

  if (pageObject.type !== "shape") {
    return null;
  }

  const restyle = (patch: ShapePatch) =>
    fireAndForget(() =>
      restyleShape({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, objectId: pageObject.id, patch }),
    );

  return (
    <>
      <ShapeKindSwitch
        kindList={isClosedShape(pageObject.shapeKind) ? CLOSED_KIND_LIST : OPEN_KIND_LIST}
        shapeKind={pageObject.shapeKind}
        onChange={(shapeKind) => restyle({ shapeKind })}
      />
      <ShapeStyleControls shapeKind={pageObject.shapeKind} style={pageObject} onChange={restyle} />
    </>
  );
}
