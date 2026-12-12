import type { ReactNode } from "react";
import styles from "./ToolbarGroup.module.scss";

interface ToolbarGroupProps {
  ariaLabel: string;
  children: ReactNode;
}

/** A floating capsule of toolbar buttons; an options bar inside it anchors to the whole capsule. */
export function ToolbarGroup({ ariaLabel, children }: ToolbarGroupProps) {
  return (
    <div className={styles.group} role="toolbar" aria-label={ariaLabel}>
      {children}
    </div>
  );
}

export function ToolbarDivider() {
  return <span className={styles.divider} data-toolbar-divider aria-hidden />;
}
