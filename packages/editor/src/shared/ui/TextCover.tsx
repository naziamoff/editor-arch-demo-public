import styles from "./TextCover.module.scss";

/** Bleed past the layout box for anti-aliased glyph edges and side bearings. */
const BLEED_PX = 1;
/** Descenders hang below the baseline; some text boxes (from pdfjs) stop at the baseline. */
const MIN_HEIGHT_EM = 1.25;

interface TextCoverProps {
  position: { x: number; y: number };
  width: number;
  height: number;
  fontSize: number;
  /** Degrees clockwise about `position`, as the text it hides is turned. */
  rotation?: number;
}

/**
 * Hides text that is painted on the page canvas while it is being edited in an overlay, so the overlay can
 * shrink to the new text without the old glyphs showing around it. Flat surface colour: on a coloured page
 * background it shows as a patch.
 */
export function TextCover({ position, width, height, fontSize, rotation = 0 }: TextCoverProps) {
  return (
    <div
      aria-hidden
      className={styles.cover}
      style={{
        left: position.x - BLEED_PX,
        top: position.y - BLEED_PX,
        width: width + 2 * BLEED_PX,
        height: Math.max(height, fontSize * MIN_HEIGHT_EM) + 2 * BLEED_PX,
        // About `position`, which sits one bleed in from the cover's corner.
        ...(rotation === 0 ? {} : { transform: `rotate(${rotation}deg)`, transformOrigin: `${BLEED_PX}px ${BLEED_PX}px` }),
      }}
    />
  );
}
