import type { ReactNode, Ref } from "react";
import styles from "./ToolbarGroup.module.scss";

interface ToolbarGroupProps {
  ariaLabel: string;
  children: ReactNode;
  /** The capsule element, for a caller that animates it. */
  ref?: Ref<HTMLDivElement>;
  className?: string;
}

/** A floating capsule of toolbar buttons; an options bar inside it anchors to the whole capsule. */
export function ToolbarGroup({ ariaLabel, children, ref, className }: ToolbarGroupProps) {
  return (
    <div ref={ref} className={className === undefined ? styles.group : `${styles.group} ${className}`} role="toolbar" aria-label={ariaLabel}>
      {children}
    </div>
  );
}

export function ToolbarDivider() {
  return <span className={styles.divider} data-toolbar-divider aria-hidden />;
}
