import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { useTranslations } from "use-intl";
import type { FormFieldKind, PageId } from "@editor/document/model/primitive";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useCurrentPageId } from "@/entities/viewport/ui/use-current-page-id";
import { FORM_FIELD_KIND_LIST } from "../config/form-field-kind";
import { FormFieldList } from "./FormFieldList";
import { FormFieldSettings } from "./FormFieldSettings";
import { useSelectedFormField } from "./use-selected-form-field";
import { KindIcon } from "./KindIcon";
import { pagePointAt, pointOnPage } from "./page-point-at";
import { usePasteFormField } from "./use-field-clipboard";
import { useAddFieldsStore, useArmedKind } from "./use-add-fields-store";
import { usePlaceFormField } from "./use-place-form-field";
import styles from "./AddFieldsPanel.module.scss";

/** A press that moves less than this on screen is a click on the card, not a drag. */
const DRAG_THRESHOLD_PX = 4;

/** A card on its way to the page: where its copy floats, in screen pixels, and whether a page lies under the pointer. */
interface Lift {
  kind: FormFieldKind;
  left: number;
  top: number;
  width: number;
  height: number;
  isOverPage: boolean;
}

interface Press {
  kind: FormFieldKind;
  startX: number;
  startY: number;
  /** Where in the card it was taken, so the copy stays under the pointer at the same spot. */
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  isLifted: boolean;
}

/**
 * Add fields: a card per kind of field. Drag a card onto the page to put a field where it is let go; click a card,
 * then the page; or press Enter on a card to put the field in the middle of the page in view.
 */
export function AddFieldsPanel() {
  const t = useTranslations();
  const readSnapshot = useReadDocumentSnapshot();
  const currentPageId = useCurrentPageId();
  const addFieldsStore = useAddFieldsStore();
  const armedKind = useArmedKind();
  const placeFormField = usePlaceFormField();
  const panelRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<Press | null>(null);
  // The click the browser sends after a drag is not a click on the card.
  const wasDraggedRef = useRef(false);
  const [lift, setLift] = useState<Lift | null>(null);
  // A selected field shows its settings in place of the list.
  const selected = useSelectedFormField();

  // With the tool on, a copied field can come back even when nothing is selected.
  usePasteFormField(panelRef);

  // Fields cannot stand upright on a turned page yet, so a turned page takes no new field.
  const pageShapeOf = (pageId: PageId) => {
    const page = readSnapshot().pageById[pageId];

    return page === undefined || page.turn !== 0 ? undefined : page;
  };

  // Turning the tool off forgets the card that waited for the page.
  useEffect(() => () => addFieldsStore.getState().disarm(), [addFieldsStore]);

  const isLifted = lift !== null;

  // Esc puts a lifted card back.
  useEffect(() => {
    if (!isLifted) return undefined;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      event.preventDefault();
      event.stopPropagation();
      pressRef.current = null;
      setLift(null);
    };

    window.addEventListener("keydown", handleKeyDown, true);

    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isLifted]);

  const handlePointerDown = (kind: FormFieldKind, event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;

    const box = event.currentTarget.getBoundingClientRect();

    event.currentTarget.setPointerCapture(event.pointerId);
    pressRef.current = {
      kind,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - box.left,
      offsetY: event.clientY - box.top,
      width: box.width,
      height: box.height,
      isLifted: false,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const press = pressRef.current;

    if (press === null) return;
    if (!press.isLifted && Math.hypot(event.clientX - press.startX, event.clientY - press.startY) < DRAG_THRESHOLD_PX) return;

    press.isLifted = true;
    setLift({
      kind: press.kind,
      left: event.clientX - press.offsetX,
      top: event.clientY - press.offsetY,
      width: press.width,
      height: press.height,
      isOverPage: pagePointAt(event.clientX, event.clientY, pageShapeOf) !== null,
    });
  };

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const press = pressRef.current;

    pressRef.current = null;

    if (press === null || !press.isLifted) return;

    wasDraggedRef.current = true;
    setTimeout(() => {
      wasDraggedRef.current = false;
    }, 0);
    setLift(null);

    const hit = pagePointAt(event.clientX, event.clientY, pageShapeOf);

    if (hit !== null) {
      addFieldsStore.getState().disarm();
      placeFormField(press.kind, hit.pageId, hit.point, "drag");
    }
  };

  const handlePointerCancel = () => {
    pressRef.current = null;
    setLift(null);
  };

  /** Enter or Space on a card: the field goes to the middle of the page in view, or of its part on screen. */
  const placeOnCurrentPage = (kind: FormFieldKind) => {
    const surface = panelRef.current?.closest("[data-surface]");
    const pageElement = currentPageId === null ? null : surface?.querySelector<HTMLElement>(`[data-page-id="${currentPageId}"]`);

    const shape = currentPageId === null ? undefined : pageShapeOf(currentPageId);

    if (currentPageId === null || pageElement === null || pageElement === undefined || shape === undefined) return;

    const box = pageElement.getBoundingClientRect();
    const centerY = Math.max(box.top, Math.min(box.bottom, window.innerHeight / 2));

    placeFormField(kind, currentPageId, pointOnPage(pageElement, shape, box.left + box.width / 2, centerY), "keyboard");
  };

  const handleClick = (kind: FormFieldKind, event: MouseEvent<HTMLButtonElement>) => {
    if (wasDraggedRef.current) return;

    // A click with no pointer behind it came from the keyboard.
    if (event.detail === 0) {
      placeOnCurrentPage(kind);

      return;
    }

    const { arm, disarm } = addFieldsStore.getState();

    if (armedKind === kind) disarm();
    else arm(kind);
  };

  const liftedEntry = lift === null ? undefined : FORM_FIELD_KIND_LIST.find((entry) => entry.kind === lift.kind);

  return (
    <div ref={panelRef} className={styles.body}>
      <p className={styles.note}>{t("addFields.panelNote")}</p>
      <div className={styles.kindGrid} role="group" aria-label={t("addFields.kindListLabel")}>
        {FORM_FIELD_KIND_LIST.map((entry) => {
          const label = t(entry.labelKey);

          return (
            <button
              key={entry.kind}
              type="button"
              className={styles.kindCard}
              aria-label={t("addFields.kindCardLabel", { kind: label })}
              aria-pressed={armedKind === entry.kind}
              data-lifted={lift?.kind === entry.kind}
              onPointerDown={(event) => handlePointerDown(entry.kind, event)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onClick={(event) => handleClick(entry.kind, event)}
            >
              <KindIcon entry={entry} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
      {selected === null ? <FormFieldList /> : <FormFieldSettings key={selected.field.id} pageId={selected.pageId} field={selected.field} />}
      {lift !== null && liftedEntry !== undefined && (
        <div
          className={styles.ghost}
          data-over-page={lift.isOverPage}
          aria-hidden
          style={{ left: lift.left, top: lift.top, width: lift.width, height: lift.height }}
        >
          <KindIcon entry={liftedEntry} />
          <span>{t(liftedEntry.labelKey)}</span>
        </div>
      )}
    </div>
  );
}
