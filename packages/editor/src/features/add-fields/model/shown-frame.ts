import type { ObjectBounds, PageTurn, Point } from "@editor/document/model/primitive";
import { footprintOf, pageBoxOf, shownBoxOf, turnedSize, type Box, type TurnedBox } from "@/shared/lib/page-turn";

/*
 * Fields are placed as the page is shown: a copy goes under its field on the screen, the next radio button too. On a
 * turned page that is not under it on the page. The work is done on the page as shown, on the boxes the fields take
 * there, then brought back. A field turns only by quarters, so the box it takes stays square to the page.
 */

/** The box the field takes on the page as shown, in page units from the shown page's top-left corner. */
export function shownFootprintOf(field: TurnedBox, page: ObjectBounds, turn: PageTurn): Box {
  return shownBoxOf(footprintOf(field), page, turn);
}

/** Where a field of `field`'s size and turn goes so that the box it takes on the page as shown is at `shownAt`. */
export function positionForShownAt(shownAt: Point, field: TurnedBox, page: ObjectBounds, turn: PageTurn): Point {
  const shown = shownFootprintOf(field, page, turn);
  const footprint = pageBoxOf({ x: shownAt.x, y: shownAt.y, width: shown.width, height: shown.height }, page, turn);
  const centerX = footprint.x + footprint.width / 2;
  const centerY = footprint.y + footprint.height / 2;

  return { x: Math.round(centerX - field.width / 2), y: Math.round(centerY - field.height / 2) };
}

/**
 * The field's turn on a page turned by `toTurn`, so it looks as it did on one turned by `fromTurn`: a field copied
 * upright off a turned page is pasted upright on any page.
 */
export function keepShownTurn<F extends TurnedBox>(field: F, fromTurn: PageTurn, toTurn: PageTurn): F {
  const { rotation: _previous, ...unturned } = field;
  const rotation = ((((field.rotation ?? 0) + fromTurn - toTurn) % 360) + 360) % 360;

  return (rotation === 0 ? unturned : { ...unturned, rotation }) as F;
}

/** The page as shown: its turned size. */
export function shownPageOf(page: ObjectBounds, turn: PageTurn): ObjectBounds {
  return turnedSize(page, turn);
}
