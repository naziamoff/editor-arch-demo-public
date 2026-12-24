import { PlusIcon } from "@phosphor-icons/react";
import { useRef, useState, type PointerEvent } from "react";
import { useTranslations } from "use-intl";
import type { Point } from "@editor/document/model/primitive";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useSelectedObject } from "@/entities/selection/ui/use-selected-object";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { turnedSize } from "@/shared/lib/page-turn";
import { addRadioOption, moveRadioGroup } from "../model/change-form-field";
import { copyFormField } from "../model/copy-form-field";
import { groupFrame, groupsOnPage, nextOptionPlace, type Box, type RadioButton } from "../model/radio-group";
import { ADD_FIELDS_TOOL_ID } from "./add-fields-tool-id";
import { useInsertFormField } from "./use-insert-form-field";
import styles from "./RadioGroupFrames.module.scss";

/** A press on a group's name that moves less than this on screen picks the group rather than moving it. */
const DRAG_THRESHOLD_PX = 3;

interface GroupDrag {
  group: number;
  start: Point;
  offset: Point;
  /** The press moved far enough to be a move. */
  isMoving: boolean;
}

/**
 * A dashed frame round each radio group on the page, its name over it, while Add fields is on or a radio button is
 * selected. The selected button's group shows a plus where its next button would go. Dragging a group's name moves
 * all of its buttons on the page.
 */
export function RadioGroupFrames({ pageId, toPagePoint }: PageLayerProps) {
  const t = useTranslations("addFields");
  const isToolActive = useIsToolActive(ADD_FIELDS_TOOL_ID);
  const page = useDocumentValue((snapshot) => snapshot.pageById[pageId]);
  const selectedObject = useSelectedObject();
  const scale = useScale();
  const readSnapshot = useReadDocumentSnapshot();
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const { insertAndSelect, nextOrdinalOf } = useInsertFormField();
  const [drag, setDrag] = useState<GroupDrag | null>(null);
  const dragRef = useRef<GroupDrag | null>(null);

  if (page === undefined) return null;

  const groupList = groupsOnPage(page.objectList);
  const selected = groupList.flatMap(({ mateList }) => mateList).find((button) => button.id === selectedObject?.objectId);

  if (groupList.length === 0 || (!isToolActive && selected === undefined)) return null;

  const pageIndex = () => readSnapshot().pageIdList.indexOf(pageId);
  const deps = { commitChange: submitChange, notifyHostAboutEvent };

  const addOption = (mateList: readonly RadioButton[], place: Box) => {
    const last = mateList[mateList.length - 1];

    if (last === undefined) return;

    // The place is the box the button takes; a turned button's own box has the same centre.
    const position = { x: Math.round(place.x + (place.width - last.width) / 2), y: Math.round(place.y + (place.height - last.height) / 2) };
    const option = { ...copyFormField(last, page, nextOrdinalOf("radio"), page.turn), position, name: "" };

    insertAndSelect(pageId, () => addRadioOption(deps, { pageId, field: option }, { pageIndex: pageIndex() }));
  };

  const showDrag = (next: GroupDrag | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  const handleNameDown = (group: number, event: PointerEvent<HTMLSpanElement>) => {
    if (event.button !== 0) return;

    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    showDrag({ group, start: toPagePoint(event), offset: { x: 0, y: 0 }, isMoving: false });
  };

  const handleNameMove = (event: PointerEvent<HTMLSpanElement>) => {
    const current = dragRef.current;

    if (current === null) return;

    const point = toPagePoint(event);
    const offset = { x: Math.round(point.x - current.start.x), y: Math.round(point.y - current.start.y) };
    const isMoving = current.isMoving || Math.hypot(offset.x, offset.y) * scale > DRAG_THRESHOLD_PX;

    showDrag({ ...current, offset, isMoving });
  };

  const handleNameUp = () => {
    const current = dragRef.current;

    showDrag(null);

    if (current === null || !current.isMoving) return;

    const mateList = groupList.find(({ group }) => group === current.group)?.mateList ?? [];
    const moveList = mateList.map((button) => ({
      objectId: button.id,
      position: { x: button.position.x + current.offset.x, y: button.position.y + current.offset.y },
    }));

    fireAndForget(() => moveRadioGroup(deps, { pageId, moveList }, { pageIndex: pageIndex() }));
  };

  return (
    <div className={styles.layer} data-layer="radio-groups">
      {groupList.map(({ group, mateList }) => {
        const isSelectedGroup = selected?.radioGroup === group;
        const offset = drag?.group === group && drag.isMoving ? drag.offset : null;
        const place = isSelectedGroup && drag === null ? nextOptionPlace(mateList, page.objectList, page, page.turn) : undefined;
        const frame = groupFrame(mateList, place);
        // Drawn upright as the page is shown, so its name sits over its top-left corner on the screen: the shown
        // box, about the same centre, turned back by the page's turn.
        const shownFrame = turnedSize(frame, page.turn);
        const frameLeft = frame.x + (frame.width - shownFrame.width) / 2;
        const frameTop = frame.y + (frame.height - shownFrame.height) / 2;
        const groupName = t("settings.groupName", { number: group });

        return (
          <div key={group}>
            <div
              className={styles.frame}
              data-selected={isSelectedGroup}
              style={{
                left: frameLeft + (offset?.x ?? 0),
                top: frameTop + (offset?.y ?? 0),
                width: shownFrame.width,
                height: shownFrame.height,
                transform: page.turn === 0 ? undefined : `rotate(${-page.turn}deg)`,
              }}
            >
              <span
                className={styles.name}
                style={{ scale: `${1 / scale}` }}
                role="button"
                tabIndex={-1}
                aria-label={t("groupFrame.move", { group: groupName })}
                onPointerDown={(event) => handleNameDown(group, event)}
                onPointerMove={handleNameMove}
                onPointerUp={handleNameUp}
                onPointerCancel={() => showDrag(null)}
                onMouseDown={(event) => event.stopPropagation()}
              >
                {groupName}
              </span>
            </div>
            {offset !== null &&
              mateList.map((button) => (
                <span
                  key={button.id}
                  className={styles.ghost}
                  style={{ left: button.position.x + offset.x, top: button.position.y + offset.y, width: button.width, height: button.height }}
                />
              ))}
            {place !== undefined && (
              <button
                type="button"
                className={styles.add}
                style={{ left: place.x + place.width / 2, top: place.y + place.height / 2, scale: `${1 / scale}` }}
                aria-label={t("groupFrame.addOption", { group: groupName })}
                onMouseDown={(event) => event.stopPropagation()}
                onClick={() => addOption(mateList, place)}
              >
                <PlusIcon weight="bold" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
