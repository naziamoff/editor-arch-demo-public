import { useRef, type CSSProperties, type KeyboardEvent } from "react";
import { useActiveFunctionalId } from "@/entities/functional/ui/use-active-functional-id";
import type { FunctionalEntry } from "@/shared/config/navigation";
import { useText } from "@/shared/i18n/use-text";
import { functionalRailTexts } from "../config/texts";
import { nextFunctionalIndex } from "../lib/next-functional-index";
import { useSwitchFunctional } from "./use-switch-functional";
import styles from "./FunctionalRail.module.scss";

/** Each item is 74 tall and they touch, so the mark of the active one sits at its index × 74. */
const ITEM_HEIGHT = 74;

interface FunctionalRailProps {
  /** The surface's blocks, in rail order, already without the ones the host left empty. */
  functionalList: readonly FunctionalEntry[];
}

/**
 * The column of tool blocks on the left. A 48 square in the active block's colour slides to the active item; the
 * focus moves with ↑ and ↓, and Enter or a click switches. With a single block there is nothing to switch to.
 */
export function FunctionalRail({ functionalList }: FunctionalRailProps) {
  const activeFunctionalId = useActiveFunctionalId();
  const switchFunctional = useSwitchFunctional();
  const text = useText(functionalRailTexts);
  /** Block names come with the block, in its owner's keys. */
  const blockText = useText();
  const itemRefList = useRef<(HTMLButtonElement | null)[]>([]);

  const activeIndex = Math.max(0, functionalList.findIndex((entry) => entry.functional.id === activeFunctionalId));
  const active = functionalList[activeIndex]?.functional;

  if (functionalList.length < 2 || active === undefined) {
    return null;
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const focusedIndex = itemRefList.current.findIndex((item) => item === document.activeElement);
    const nextIndex = nextFunctionalIndex(focusedIndex === -1 ? activeIndex : focusedIndex, functionalList.length, event.key);

    if (nextIndex === null) return;

    event.preventDefault();
    itemRefList.current[nextIndex]?.focus();
  };

  return (
    <nav
      className={styles.rail}
      aria-label={text("functional.railLabel")}
      style={{ "--editor-functional-color": active.color } as CSSProperties}
      onKeyDown={handleKeyDown}
    >
      <span className={styles.mark} aria-hidden style={{ transform: `translateY(${activeIndex * ITEM_HEIGHT}px)` }} />
      {functionalList.map(({ functional }, index) => {
        const { id: functionalId, labelKey, descriptionKey, Icon, color, ink } = functional;
        const isActive = index === activeIndex;

        return (
          <button
            key={functionalId}
            ref={(element) => {
              itemRefList.current[index] = element;
            }}
            type="button"
            className={styles.item}
            data-functional={functionalId}
            aria-current={isActive ? "page" : undefined}
            aria-describedby={`functional-tip-${functionalId}`}
            // Roving focus: Tab lands on the active block, the arrows move between blocks.
            tabIndex={isActive ? 0 : -1}
            style={{ "--editor-functional-color": color, "--editor-functional-ink": ink } as CSSProperties}
            onClick={() => switchFunctional(functional)}
          >
            <span className={styles.tile} aria-hidden>
              <Icon weight="duotone" />
            </span>
            <span className={styles.label}>{blockText(labelKey)}</span>
            <span id={`functional-tip-${functionalId}`} role="tooltip" className={styles.tooltip}>
              {blockText(descriptionKey)}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
