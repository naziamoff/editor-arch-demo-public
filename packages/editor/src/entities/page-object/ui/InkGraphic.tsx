import type { InkBrush, Point } from "@editor/document/model/primitive";
import { inkAppearance, inkBounds, inkPathData } from "@editor/geometry/ink-path";
import styles from "./InkGraphic.module.scss";

/** A pointer this close to a stroke (in page units) still picks it. */
const MIN_HIT_WIDTH = 14;

interface InkGraphicProps {
  ink: { brush: InkBrush; pointList: Point[]; color: string; width: number; opacity: number };
  /** Adds an invisible, wider copy of the stroke that takes the pointer. */
  withHitArea?: boolean;
}

/** Draws a freehand stroke inside its own box: the box's top-left corner is the SVG's origin. */
export function InkGraphic({ ink, withHitArea = false }: InkGraphicProps) {
  const pathData = inkPathData(ink.pointList);
  const { width, height } = inkBounds(ink.pointList);
  const { strokeWidth, opacity, blendMode } = inkAppearance(ink.brush, ink.width, ink.opacity);

  return (
    <svg className={styles.graphic} width={Math.max(1, width)} height={Math.max(1, height)} aria-hidden>
      <path
        d={pathData}
        fill="none"
        stroke={ink.color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={opacity}
        style={{ mixBlendMode: blendMode }}
      />
      {withHitArea && (
        <path
          className={styles.hitArea}
          d={pathData}
          fill="none"
          stroke="transparent"
          strokeWidth={Math.max(MIN_HIT_WIDTH, strokeWidth + 8)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
