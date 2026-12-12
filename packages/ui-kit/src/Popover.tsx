import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./Popover.module.scss";

interface PopoverProps {
  /** The control that opens the popover; gets whether it is open and a toggle. */
  trigger: (state: { isOpen: boolean; toggle: () => void }) => ReactNode;
  /** The popover content; gets a function that closes it. */
  children: (close: () => void) => ReactNode;
  align?: "center" | "end";
  className?: string;
}

/** A control with a menu under it. A press outside or Escape closes the menu. */
export function Popover({ trigger, children, align = "center", className }: PopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || anchorRef.current?.contains(event.target) !== true) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setIsOpen(false);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen]);

  return (
    <div ref={anchorRef} className={[styles.anchor, className].filter(Boolean).join(" ")}>
      {trigger({ isOpen, toggle: () => setIsOpen((wasOpen) => !wasOpen) })}
      {isOpen && (
        <div className={styles.popover} data-align={align}>
          {children(() => setIsOpen(false))}
        </div>
      )}
    </div>
  );
}
