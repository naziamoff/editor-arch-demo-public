import { useEffect, useRef } from "react";
import { useTranslations } from "use-intl";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { DETECT_FIELDS_TOOL_ID } from "./detect-fields-tool-id";
import { useDetectState, useDetectStore } from "./use-detect-store";
import { useFoundPlaces } from "./use-found-places";
import { usePlaceName } from "./use-place-name";
import styles from "./DetectFieldsLayer.module.scss";

/** Closer than this to the scroll area's top or bottom, in pixels, and the place counts as out of view. */
const EDGE_MARGIN_PX = 80;

/** While Detect fields is active: each place found on the page, dashed until it is added; a click turns it off and on. */
export function DetectFieldsLayer({ pageId }: PageLayerProps) {
  const isActive = useIsToolActive(DETECT_FIELDS_TOOL_ID);

  return isActive ? <PlaceBoxes pageId={pageId} /> : null;
}

function PlaceBoxes({ pageId }: { pageId: string }) {
  const t = useTranslations("detectFields");
  const placeName = usePlaceName();
  const placeList = useFoundPlaces().filter((place) => place.pageId === pageId);
  const store = useDetectStore();
  const excludedKeySet = useDetectState((state) => state.excludedKeySet);
  const shownKey = useDetectState((state) => state.shownKey);
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = shownKey === null ? null : layerRef.current?.querySelector<HTMLElement>(`[data-place-key="${CSS.escape(shownKey)}"]`);
    const scroller = element?.closest<HTMLElement>("[data-page-scroller]");

    if (element === null || element === undefined || scroller === null || scroller === undefined) return;

    const box = element.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();

    if (box.top >= view.top + EDGE_MARGIN_PX && box.bottom <= view.bottom - EDGE_MARGIN_PX) return;

    const isReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    element.scrollIntoView({ block: "center", inline: "nearest", behavior: isReducedMotion ? "auto" : "smooth" });
  }, [shownKey]);

  return (
    <div ref={layerRef} className={styles.layer}>
      {placeList.map((place) => {
        const isIn = !excludedKeySet.has(place.key);
        const name = placeName(place);

        return (
          <button
            key={place.key}
            type="button"
            className={styles.place}
            data-place-key={place.key}
            data-kind={place.kind}
            data-current={place.key === shownKey}
            aria-pressed={isIn}
            aria-label={t(isIn ? "placeIn" : "placeOut", { name })}
            style={{ left: place.position.x, top: place.position.y, width: place.width, height: place.height }}
            // The page under it must not select or drag.
            onMouseDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              store.getState().toggle(place.key);
            }}
          >
            {place.kind !== "checkbox" && <span className={styles.label}>{name}</span>}
          </button>
        );
      })}
    </div>
  );
}
