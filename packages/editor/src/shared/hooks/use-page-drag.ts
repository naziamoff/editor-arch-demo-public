import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import type { PageId } from "@editor/document/model/primitive";
import type { MovePages } from "@/shared/config/feature-definition";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { isSameOrder, orderWithMoved } from "@/shared/lib/page-order";
import { insertionAt, type CardBox, type CardFlow, type Insertion } from "@/shared/lib/drag-insertion";
import { beforePageIdForStep } from "@/shared/lib/page-step";
import { springKeyframes, type Spring } from "@/shared/lib/spring";

/** How far the pointer goes with the button held before a press becomes a drag; less is a click. */
const DRAG_THRESHOLD = 4;
/** How far the cards on either side of the line move apart. */
const NEIGHBOUR_SHIFT = 8;
/** The band at the scroller's top and bottom where the list scrolls by itself, faster nearer the edge. */
const AUTO_SCROLL_EDGE = 56;
const AUTO_SCROLL_FASTEST = 18;
/** The landing: at the hand's speed, with a light bounce. */
const LANDING_SPRING: Spring = { durationMs: 350, bounce: 0.2 };
/** The way back after Esc or a drop outside the list: quick, so it does not read as arguing. */
const RETURN_SPRING: Spring = { durationMs: 200, bounce: 0 };
/** The other cards take their new places in the time the neighbours move apart. */
const SLIDE_MS = 250;
const SLIDE_EASE_FALLBACK = "cubic-bezier(0.77, 0, 0.175, 1)";
/** How much of the pointer's last path gives the hand's speed at the drop. */
const VELOCITY_WINDOW_MS = 80;

/**
 * The list marks its parts with data attributes: each card with `data-page-card-id`, the part a press on drags it
 * with `data-page-button`, and the sheet whose trace stays behind with `data-page-frame`.
 */
const CARD_SELECTOR = "[data-page-card-id]";
const PAGE_BUTTON_SELECTOR = "[data-page-button]";

/** What the list shows while pages are carried: the badge on the card in hand, the traces of the others. */
export interface Carry {
  grabbedPageId: PageId;
  pageIdList: readonly PageId[];
}

interface PageDragOptions {
  /** What scrolls: the list itself or an element around it. */
  scrollerRef: RefObject<HTMLElement | null>;
  /** The cards' positioned parent: card boxes, the line and the trace are in its coordinates. */
  listRef: RefObject<HTMLElement | null>;
  lineRef: RefObject<HTMLElement | null>;
  traceRef: RefObject<HTMLElement | null>;
  flow: CardFlow;
  order: readonly PageId[];
  /** A list without selection drags the pressed page alone. */
  selectedPageIdList?: readonly PageId[];
  /** Null when the host turned moving pages off: no drag, no keyboard move. */
  movePages: MovePages | null;
  /** A page dragged while not selected becomes the only selected one. */
  onSelectOnly?(pageId: PageId): void;
}

const NO_PAGE_LIST: readonly PageId[] = [];

export interface PageDrag {
  carry: Carry | null;
  onPointerDown(event: PointerEvent<HTMLElement>): void;
  /** Swallows the click that ends a drag, so the drop does not also pick the page. */
  onClickCapture(event: MouseEvent<HTMLElement>): void;
  /** Moves one page `step` places along the order; null when it cannot move. */
  moveByStep: ((pageId: PageId, step: number) => void) | null;
}

interface Press {
  pointerId: number;
  startX: number;
  startY: number;
  pageId: PageId;
  button: HTMLElement;
}

interface Drag {
  pageIdList: readonly PageId[];
  grabbedPageId: PageId;
  grabbed: HTMLElement;
  cardById: Map<PageId, HTMLElement>;
  orderAtStart: readonly PageId[];
  boxList: CardBox[];
  flow: CardFlow;
  gap: number;
  /** Where the list's content starts on screen at the drag's start: a pointer minus it, plus the scroll since, is in list coordinates. */
  originX: number;
  originY: number;
  scrollerRect: DOMRect;
  scrollLeftAtStart: number;
  scrollTopAtStart: number;
  /** As far as the list scrolled before the drag: the card in hand must not stretch it as it nears the bottom. */
  scrollTopMax: number;
  isReducedMotion: boolean;
  pointerX: number;
  pointerY: number;
  sampleList: { time: number; x: number; y: number }[];
  insertion: Insertion | null;
  shiftedList: HTMLElement[];
  autoScrollFrame: number | null;
}

/** The cards' places before a move, so they can glide from there to where the new order puts them. */
interface PendingGlide {
  fromById: Map<PageId, { left: number; top: number }>;
  /** The card in hand lands with a spring at the hand's speed; the others slide. */
  grabbedPageId: PageId | null;
  velocity: { x: number; y: number };
  /** The page the keyboard moved keeps the focus. */
  focusPageId: PageId | null;
  isReducedMotion: boolean;
}

function stopAutoScroll(drag: Drag) {
  if (drag.autoScrollFrame !== null) cancelAnimationFrame(drag.autoScrollFrame);

  drag.autoScrollFrame = null;
}

function isReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function cardMapOf(list: HTMLElement): Map<PageId, HTMLElement> {
  return new Map(
    Array.from(list.querySelectorAll<HTMLElement>(CARD_SELECTOR)).map((card) => [card.dataset.pageCardId as PageId, card]),
  );
}

function placesOf(cardById: Map<PageId, HTMLElement>): Map<PageId, { left: number; top: number }> {
  return new Map(
    Array.from(cardById, ([pageId, card]) => {
      const { left, top } = card.getBoundingClientRect();

      return [pageId, { left, top }];
    }),
  );
}

function slideEaseOf(list: HTMLElement): string {
  return getComputedStyle(list).getPropertyValue("--editor-motion-ease-in-out").trim() || SLIDE_EASE_FALLBACK;
}

function velocityOf(sampleList: Drag["sampleList"]): { x: number; y: number } {
  const first = sampleList[0];
  const last = sampleList.at(-1);

  if (first === undefined || last === undefined || last.time - first.time < 1) return { x: 0, y: 0 };

  const elapsed = last.time - first.time;

  return { x: (last.x - first.x) / elapsed, y: (last.y - first.y) / elapsed };
}

/**
 * Dragging pages to a new place in a list of page cards (the page grid, the thumbnails panel), and moving one with ⌥
 * and an arrow. The motion follows the hand, not React: while dragging, positions are written straight into the
 * elements and the list renders only when the drag
 * starts and ends. After the core takes the new order, every card glides from where it was to its new place.
 */
export function usePageDrag({
  scrollerRef,
  listRef,
  lineRef,
  traceRef,
  order,
  flow,
  selectedPageIdList = NO_PAGE_LIST,
  movePages,
  onSelectOnly,
}: PageDragOptions): PageDrag {
  const [carry, setCarry] = useState<Carry | null>(null);
  const fireAndForget = useFireAndForget();
  const pressRef = useRef<Press | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const pendingGlideRef = useRef<PendingGlide | null>(null);
  const isClickSwallowedRef = useRef(false);
  const detachRef = useRef<(() => void) | null>(null);
  const latestRef = useRef({ order, selectedPageIdList, movePages, onSelectOnly, flow });

  latestRef.current = { order, selectedPageIdList, movePages, onSelectOnly, flow };

  const hideMarks = useCallback(() => {
    if (lineRef.current !== null) delete lineRef.current.dataset.shown;
    if (traceRef.current !== null) delete traceRef.current.dataset.shown;
  }, [lineRef, traceRef]);

  /** Puts the card in hand under the pointer and the line where the pages would go. Reads no layout. */
  const follow = useCallback(
    (drag: Drag) => {
      const scroller = scrollerRef.current;
      const press = pressRef.current;

      if (scroller === null || press === null) return;

      const scrollX = scroller.scrollLeft - drag.scrollLeftAtStart;
      const scrollY = scroller.scrollTop - drag.scrollTopAtStart;

      drag.grabbed.style.transform = `translate(${drag.pointerX - press.startX + scrollX}px, ${drag.pointerY - press.startY + scrollY}px)`;

      const insertion = insertionAt(
        { x: drag.pointerX - drag.originX + scrollX, y: drag.pointerY - drag.originY + scrollY },
        drag.boxList,
        drag.gap,
        drag.flow,
      );

      if (insertion?.index === drag.insertion?.index && insertion?.lineY === drag.insertion?.lineY) return;

      drag.insertion = insertion;

      const line = lineRef.current;

      if (line !== null && insertion !== null) {
        line.style.transform = `translate(${insertion.lineX}px, ${insertion.lineY}px)`;
        line.dataset.shown = "";
      }

      for (const card of drag.shiftedList) card.style.translate = "";

      drag.shiftedList = [];

      if (insertion === null || drag.isReducedMotion) return;

      const shift = (index: number | null, distance: number) => {
        const pageId = index === null ? undefined : drag.orderAtStart[index];
        const card = pageId === undefined ? undefined : drag.cardById.get(pageId);

        if (card === undefined || card === drag.grabbed) return;

        card.style.translate = drag.flow === "rows" ? `${distance}px 0` : `0 ${distance}px`;
        drag.shiftedList.push(card);
      };

      shift(insertion.previousIndex, -NEIGHBOUR_SHIFT);
      shift(insertion.nextIndex, NEIGHBOUR_SHIFT);
    },
    [scrollerRef, lineRef],
  );

  const autoScroll = useCallback(
    (drag: Drag) => {
      const scroller = scrollerRef.current;

      if (scroller === null) return;

      const fromTop = drag.pointerY - drag.scrollerRect.top;
      const fromBottom = drag.scrollerRect.bottom - drag.pointerY;
      const speed =
        fromTop < AUTO_SCROLL_EDGE
          ? -AUTO_SCROLL_FASTEST * (1 - Math.max(fromTop, 0) / AUTO_SCROLL_EDGE)
          : fromBottom < AUTO_SCROLL_EDGE
            ? AUTO_SCROLL_FASTEST * (1 - Math.max(fromBottom, 0) / AUTO_SCROLL_EDGE)
            : 0;

      if (speed === 0) {
        stopAutoScroll(drag);

        return;
      }

      if (drag.autoScrollFrame !== null) return;

      const step = () => {
        drag.autoScrollFrame = null;
        scroller.scrollTop = Math.min(Math.max(scroller.scrollTop + speed, 0), drag.scrollTopMax);
        follow(drag);
        autoScroll(drag);
      };

      drag.autoScrollFrame = requestAnimationFrame(step);
    },
    [scrollerRef, follow],
  );

  /** Lets the card in hand go: its shadow and its place above the others go once it has landed. */
  const settle = useCallback(
    (grabbed: HTMLElement, animation: Animation | null) => {
      const finish = () => delete grabbed.dataset.lifted;

      if (animation === null) finish();
      else animation.finished.then(finish, finish);
    },
    [],
  );

  /** The pages stay where they were: the card in hand springs back quickly, the line and the gap go at once. */
  const returnHome = useCallback(
    (drag: Drag) => {
      const list = listRef.current;
      const press = pressRef.current;
      const scroller = scrollerRef.current;

      hideMarks();

      for (const card of drag.shiftedList) card.style.translate = "";

      if (list !== null) delete list.dataset.dragging;

      const offset =
        press === null || scroller === null
          ? { x: 0, y: 0 }
          : {
              x: drag.pointerX - press.startX + scroller.scrollLeft - drag.scrollLeftAtStart,
              y: drag.pointerY - press.startY + scroller.scrollTop - drag.scrollTopAtStart,
            };

      drag.grabbed.style.transform = "";

      if (drag.isReducedMotion) {
        settle(drag.grabbed, null);
      } else {
        const { keyframeList, durationMs } = springKeyframes(offset, { x: 0, y: 0 }, RETURN_SPRING);

        settle(drag.grabbed, drag.grabbed.animate(keyframeList, { duration: durationMs }));
      }

      setCarry(null);
    },
    [listRef, scrollerRef, hideMarks, settle],
  );

  const detach = useCallback(() => {
    detachRef.current?.();
    detachRef.current = null;
  }, []);

  /** The drop: the core gets the new order, and the cards glide once it is in (see the layout effect below). */
  const drop = useCallback(
    (drag: Drag, beforePageId: PageId | null) => {
      const { movePages: move } = latestRef.current;

      if (move === null) {
        returnHome(drag);

        return;
      }

      hideMarks();

      const pendingGlide: PendingGlide = {
        fromById: placesOf(drag.cardById),
        grabbedPageId: drag.grabbedPageId,
        velocity: velocityOf(drag.sampleList),
        focusPageId: null,
        isReducedMotion: drag.isReducedMotion,
      };

      pendingGlideRef.current = pendingGlide;
      fireAndForget(() =>
        move(drag.pageIdList, beforePageId).catch((error: unknown) => {
          if (pendingGlideRef.current === pendingGlide) {
            pendingGlideRef.current = null;
            returnHome(drag);
          }

          throw error;
        }),
      );
    },
    [fireAndForget, hideMarks, returnHome],
  );

  const startDrag = useCallback(
    (press: Press, pointerX: number, pointerY: number): Drag | null => {
      const list = listRef.current;
      const scroller = scrollerRef.current;

      if (list === null || scroller === null) return null;

      const { order: orderAtStart, selectedPageIdList: selected, onSelectOnly: selectOnly, flow: cardFlow } = latestRef.current;
      const isSelected = selected.includes(press.pageId);
      const pageIdList = isSelected ? selected : [press.pageId];
      const cardById = cardMapOf(list);
      const grabbed = cardById.get(press.pageId);

      if (grabbed === undefined) return null;
      if (!isSelected) selectOnly?.(press.pageId);

      try {
        press.button.setPointerCapture(press.pointerId);
      } catch {
        // The pointer is gone already; the window still hears its end.
      }

      const boxList = orderAtStart.map((pageId) => {
        const card = cardById.get(pageId);

        return card === undefined
          ? { left: 0, top: 0, width: 0, height: 0 }
          : { left: card.offsetLeft, top: card.offsetTop, width: card.offsetWidth, height: card.offsetHeight };
      });
      // The line stands in the middle of the gap between cards: across a row, or between one card and the next below.
      const listStyle = getComputedStyle(list);
      const gap = Number.parseFloat(cardFlow === "rows" ? listStyle.columnGap : listStyle.rowGap) || 0;
      const listRect = list.getBoundingClientRect();
      // A list that scrolls itself has its content moved by its scroll already; one inside a scroller moves on screen.
      const isScroller = list === scroller;
      const frame = grabbed.querySelector<HTMLElement>("[data-page-frame]");
      const trace = traceRef.current;

      if (frame !== null && trace !== null) {
        trace.style.left = `${frame.offsetLeft}px`;
        trace.style.top = `${frame.offsetTop}px`;
        trace.style.width = `${frame.offsetWidth}px`;
        trace.style.height = `${frame.offsetHeight}px`;
        trace.dataset.shown = "";
      }

      for (const animation of grabbed.getAnimations()) animation.cancel();

      grabbed.dataset.lifted = "";
      list.dataset.dragging = "";
      setCarry({ grabbedPageId: press.pageId, pageIdList });

      return {
        pageIdList,
        grabbedPageId: press.pageId,
        grabbed,
        cardById,
        orderAtStart,
        boxList,
        flow: cardFlow,
        gap,
        originX: listRect.left + list.clientLeft - (isScroller ? scroller.scrollLeft : 0),
        originY: listRect.top + list.clientTop - (isScroller ? scroller.scrollTop : 0),
        scrollerRect: scroller.getBoundingClientRect(),
        scrollLeftAtStart: scroller.scrollLeft,
        scrollTopAtStart: scroller.scrollTop,
        scrollTopMax: scroller.scrollHeight - scroller.clientHeight,
        isReducedMotion: isReducedMotion(),
        pointerX,
        pointerY,
        sampleList: [],
        insertion: null,
        shiftedList: [],
        autoScrollFrame: null,
      };
    },
    [listRef, scrollerRef, traceRef],
  );

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (latestRef.current.movePages === null || event.button !== 0 || dragRef.current !== null) return;

      const button = event.target instanceof Element ? event.target.closest<HTMLElement>(PAGE_BUTTON_SELECTOR) : null;
      const pageId = button?.closest<HTMLElement>(CARD_SELECTOR)?.dataset.pageCardId;

      if (button === null || button === undefined || pageId === undefined) return;

      pressRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, pageId, button };

      const end = (drag: Drag | null, outcome: "drop" | "return") => {
        detach();
        dragRef.current = null;

        if (drag === null) return;

        stopAutoScroll(drag);
        isClickSwallowedRef.current = true;
        setTimeout(() => {
          isClickSwallowedRef.current = false;
        });

        const insertion = drag.insertion;
        const isInside =
          drag.pointerX >= drag.scrollerRect.left &&
          drag.pointerX <= drag.scrollerRect.right &&
          drag.pointerY >= drag.scrollerRect.top &&
          drag.pointerY <= drag.scrollerRect.bottom;

        if (outcome === "return" || insertion === null || !isInside) {
          returnHome(drag);

          return;
        }

        const beforePageId = drag.orderAtStart[insertion.index] ?? null;
        const isMove = !isSameOrder(orderWithMoved(drag.orderAtStart, drag.pageIdList, beforePageId), drag.orderAtStart);

        if (isMove) drop(drag, beforePageId);
        else returnHome(drag);
      };

      const handleMove = (moveEvent: globalThis.PointerEvent) => {
        const press = pressRef.current;

        if (press === null || moveEvent.pointerId !== press.pointerId) return;

        let drag = dragRef.current;

        if (drag === null) {
          if (Math.hypot(moveEvent.clientX - press.startX, moveEvent.clientY - press.startY) < DRAG_THRESHOLD) return;

          drag = startDrag(press, moveEvent.clientX, moveEvent.clientY);

          if (drag === null) {
            detach();

            return;
          }

          dragRef.current = drag;
        }

        const now = moveEvent.timeStamp;

        drag.pointerX = moveEvent.clientX;
        drag.pointerY = moveEvent.clientY;
        drag.sampleList.push({ time: now, x: moveEvent.clientX, y: moveEvent.clientY });
        drag.sampleList = drag.sampleList.filter((sample) => now - sample.time <= VELOCITY_WINDOW_MS);
        follow(drag);
        autoScroll(drag);
      };

      const handleUp = (upEvent: globalThis.PointerEvent) => {
        if (upEvent.pointerId !== pressRef.current?.pointerId) return;

        end(dragRef.current, upEvent.type === "pointercancel" ? "return" : "drop");
      };

      // Esc puts the pages back; it is caught first, so the list does not also clear its selection.
      const handleKeyDown = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key !== "Escape" || dragRef.current === null) return;

        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        end(dragRef.current, "return");
      };

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleUp);
      window.addEventListener("keydown", handleKeyDown, true);
      detachRef.current = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleUp);
        window.removeEventListener("keydown", handleKeyDown, true);
      };
    },
    [detach, drop, follow, autoScroll, returnHome, startDrag],
  );

  const onClickCapture = useCallback((event: MouseEvent<HTMLElement>) => {
    if (!isClickSwallowedRef.current) return;

    isClickSwallowedRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  }, []);

  const moveByStep = useCallback(
    (pageId: PageId, step: number) => {
      const { order: currentOrder, movePages: move } = latestRef.current;
      const list = listRef.current;
      const beforePageId = beforePageIdForStep(currentOrder, pageId, step);

      if (move === null || list === null || beforePageId === undefined || dragRef.current !== null) return;

      const pendingGlide: PendingGlide = {
        fromById: placesOf(cardMapOf(list)),
        grabbedPageId: null,
        velocity: { x: 0, y: 0 },
        focusPageId: pageId,
        isReducedMotion: isReducedMotion(),
      };

      pendingGlideRef.current = pendingGlide;
      fireAndForget(() =>
        move([pageId], beforePageId).catch((error: unknown) => {
          if (pendingGlideRef.current === pendingGlide) pendingGlideRef.current = null;

          throw error;
        }),
      );
    },
    [listRef, fireAndForget],
  );

  // The new order is in: every card glides from where it was. A layout effect, so nothing paints in between.
  useLayoutEffect(() => {
    const pendingGlide = pendingGlideRef.current;
    const list = listRef.current;

    if (pendingGlide === null || list === null) return;

    pendingGlideRef.current = null;

    const cardById = cardMapOf(list);

    delete list.dataset.dragging;

    for (const card of cardById.values()) {
      for (const animation of card.getAnimations()) animation.cancel();

      card.style.transform = "";
      card.style.translate = "";
    }

    const toById = placesOf(cardById);
    const ease = slideEaseOf(list);

    for (const [pageId, card] of cardById) {
      const from = pendingGlide.fromById.get(pageId);
      const to = toById.get(pageId);
      const isGrabbed = pageId === pendingGlide.grabbedPageId;
      const offset = from === undefined || to === undefined ? { x: 0, y: 0 } : { x: from.left - to.left, y: from.top - to.top };
      const isStill = Math.abs(offset.x) < 0.5 && Math.abs(offset.y) < 0.5;

      if (pendingGlide.isReducedMotion || isStill) {
        if (isGrabbed) settle(card, null);

        continue;
      }

      if (isGrabbed) {
        const { keyframeList, durationMs } = springKeyframes(offset, pendingGlide.velocity, LANDING_SPRING);

        settle(card, card.animate(keyframeList, { duration: durationMs }));
      } else {
        card.animate([{ transform: `translate(${offset.x}px, ${offset.y}px)` }, { transform: "none" }], {
          duration: SLIDE_MS,
          easing: ease,
        });
      }
    }

    if (pendingGlide.focusPageId !== null) {
      cardById.get(pendingGlide.focusPageId)?.querySelector<HTMLElement>(PAGE_BUTTON_SELECTOR)?.focus();
    }

    setCarry(null);
  }, [order, listRef, settle]);

  // Leaving the list mid-drag lets the window listeners go with it.
  useEffect(() => () => detach(), [detach]);

  return { carry, onPointerDown, onClickCapture, moveByStep: movePages === null ? null : moveByStep };
}
