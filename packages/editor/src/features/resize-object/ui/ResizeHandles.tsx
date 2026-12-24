import type { CSSProperties, MouseEvent } from "react";
import type { ResizeHandle } from "../model/resize-frame";
import styles from "./ResizeHandles.module.scss";

interface ResizeHandlesProps {
  handleList: readonly ResizeHandle[];
  /** The page view's zoom: handles keep their size on screen. */
  scale: number;
  /** The page is turned a quarter: its edges run the other way on the screen, and so do the handles' cursors. */
  isSideways: boolean;
  onHandleMouseDown(handle: ResizeHandle, event: MouseEvent): void;
}

/** Square handles on the selection frame of the object's box. */
export function ResizeHandles({ handleList, scale, isSideways, onHandleMouseDown }: ResizeHandlesProps) {
  return (
    <div className={styles.frame} data-sideways={isSideways} style={{ "--resize-scale": scale } as CSSProperties} aria-hidden>
      {handleList.map((handle) => (
        <span
          key={handle}
          className={styles.handle}
          data-handle={handle}
          onMouseDown={(event) => onHandleMouseDown(handle, event)}
        />
      ))}
    </div>
  );
}
