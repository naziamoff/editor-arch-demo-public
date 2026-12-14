import type { CSSProperties, MouseEvent } from "react";
import styles from "./RotateHandle.module.scss";

interface RotateHandleProps {
  /** The page view's zoom: the handle keeps its size and distance on screen. */
  scale: number;
  /** Gets the frame the handle hangs from: its on-screen box is centred on the object's centre at any turn. */
  onMouseDown(event: MouseEvent, frame: HTMLElement): void;
}

/** A round handle on a stem above the middle of the frame's top side; it turns with the object. */
export function RotateHandle({ scale, onMouseDown }: RotateHandleProps) {
  return (
    <div className={styles.frame} style={{ "--rotate-scale": scale } as CSSProperties} aria-hidden>
      <span className={styles.stem} />
      <span
        className={styles.handle}
        data-rotate-handle
        onMouseDown={(event) => {
          const frame = event.currentTarget.parentElement;

          if (frame !== null) onMouseDown(event, frame);
        }}
      />
    </div>
  );
}
